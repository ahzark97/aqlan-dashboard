-- 0035: late fees (denda telat) and forced move-out (keluar paksa).
-- Spec: docs/LATE-FEE-SPEC.md. Everything is owner-only.
--
-- Late fee: one rule for the kos. It only applies to rent due on or after the
-- day the rule was saved (late_fee_since). The grace days are the existing
-- overdue_grace_days. A fee is its own bill (kind late_fee) pointing at the
-- rent bill; the owner charges it with a button and can remove it.
--
-- Forced move-out: ends the stay like move_out, then uses the deposit paid to
-- cover unpaid bills, oldest first. Those payments have method 'deposit' and
-- are NOT income: the kept part of the deposit already counts as income
-- (deposit_amount - deposit_returned_amount), so counting them would double it.

alter table public.property_settings
  add column if not exists late_fee_kind   text     not null default 'none'
    check (late_fee_kind in ('none', 'once', 'daily')),
  add column if not exists late_fee_amount bigint   not null default 0 check (late_fee_amount >= 0),
  add column if not exists late_fee_cap    bigint   check (late_fee_cap > 0),
  add column if not exists late_fee_since  date,
  add column if not exists evict_warn_days smallint not null default 14 check (evict_warn_days between 3 and 90);

alter table public.property_settings drop constraint if exists late_fee_rule_complete;
alter table public.property_settings add constraint late_fee_rule_complete
  check (late_fee_kind = 'none' or (late_fee_amount > 0 and late_fee_since is not null));

alter table public.invoices
  add column if not exists parent_invoice_id uuid references public.invoices(id);
alter table public.invoices drop constraint if exists invoices_late_fee_parent;
alter table public.invoices add constraint invoices_late_fee_parent
  check ((kind = 'late_fee') = (parent_invoice_id is not null));
create unique index if not exists invoices_one_live_late_fee
  on public.invoices (parent_invoice_id) where status <> 'void';

alter table public.tenancies
  add column if not exists ended_reason text check (ended_reason in ('forced'));

-- Income leaves out payments made from the deposit (see top).
create or replace view public.monthly_finance with (security_invoker = true) as
 with income as (
   select date_trunc('month', p.paid_on)::date as month, sum(p.amount) as amt
     from public.payments p join public.invoices i_1 on i_1.id = p.invoice_id
    where p.voided_at is null and i_1.kind <> 'deposit' and p.method <> 'deposit'
    group by 1
 ), deposit_kept as (
   select date_trunc('month', deposit_returned_on)::date as month,
          sum(deposit_amount - deposit_returned_amount) as amt
     from public.tenancies where deposit_returned_on is not null group by 1
 ), bills as (
   select date_trunc('month', paid_on)::date as month, sum(amount) as amt
     from public.expenses where paid_on is not null group by 1
 ), repairs as (
   select date_trunc('month', event_date)::date as month, sum(cost) as amt
     from public.facility_events where cost > 0 group by 1
 ), months as (
   select month from income union select month from deposit_kept
   union select month from bills union select month from repairs
 )
 select m.month,
        coalesce(i.amt, 0) as income_rent_and_fees,
        coalesce(d.amt, 0) as income_deposit_kept,
        coalesce(b.amt, 0) as expense_bills,
        coalesce(r.amt, 0) as expense_repairs,
        coalesce(i.amt, 0) + coalesce(d.amt, 0) - coalesce(b.amt, 0) - coalesce(r.amt, 0) as net
   from months m
   left join income i on i.month = m.month
   left join deposit_kept d on d.month = m.month
   left join bills b on b.month = m.month
   left join repairs r on r.month = m.month;

-- The fee a rent bill has earned so far under the rule (0 = none).
-- A paid bill stops counting on the day it was fully paid.
create or replace function public.late_fee_amount(p_invoice_id uuid)
returns bigint language plpgsql stable security invoker set search_path = '' as $$
declare
  s public.property_settings;
  i public.invoices;
  v_end  date;
  v_late int;
begin
  select * into s from public.property_settings limit 1;
  select * into i from public.invoices where id = p_invoice_id;
  if not found or s.late_fee_kind = 'none' or i.kind <> 'rent' or i.status = 'void'
     or s.late_fee_since is null or i.due_date < s.late_fee_since then
    return 0;
  end if;
  if i.status = 'paid' then
    select max(paid_on) into v_end from public.payments where invoice_id = i.id and voided_at is null;
  end if;
  v_end  := coalesce(v_end, (now() at time zone 'Asia/Jakarta')::date);
  v_late := v_end - i.due_date - coalesce(s.overdue_grace_days, 3);
  if v_late <= 0 then
    return 0;
  end if;
  if s.late_fee_kind = 'once' then
    return s.late_fee_amount;
  end if;
  return least(s.late_fee_amount * v_late, coalesce(s.late_fee_cap, s.late_fee_amount * v_late));
end;
$$;

-- One row per rent bill that has earned a fee or has one: what it would be
-- now, and the fee bill if there is one. waived = a removed fee and no live one.
create or replace function public.late_fee_status()
returns table (rent_invoice_id uuid, tenancy_id uuid, suggested bigint,
               fee_id uuid, fee_amount bigint, fee_status public.invoice_status, waived boolean)
language sql stable security invoker set search_path = '' as $$
  select r.id, r.tenancy_id, public.late_fee_amount(r.id),
         f.id, f.amount, f.status,
         (f.id is null and exists (select 1 from public.invoices v
                                    where v.parent_invoice_id = r.id and v.status = 'void'))
    from public.invoices r
    left join public.invoices f on f.parent_invoice_id = r.id and f.status <> 'void'
   where r.kind = 'rent' and r.status <> 'void'
     and (f.id is not null or public.late_fee_amount(r.id) > 0);
$$;

-- Charge (or refresh, while still unpaid) the fee on a rent bill.
create or replace function public.charge_late_fee(p_rent_invoice_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  r public.invoices;
  f public.invoices;
  v_amt bigint;
  v_id  uuid;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa menagih denda.';
  end if;
  select * into r from public.invoices where id = p_rent_invoice_id and kind = 'rent' for update;
  if not found then
    raise exception 'Tagihan sewa tidak ditemukan.';
  end if;
  v_amt := public.late_fee_amount(r.id);
  if v_amt <= 0 then
    raise exception 'Tagihan ini belum kena denda.';
  end if;
  select * into f from public.invoices where parent_invoice_id = r.id and status <> 'void' for update;
  if found then
    if f.status <> 'unpaid' or exists (select 1 from public.payments where invoice_id = f.id and voided_at is null) then
      raise exception 'Denda tagihan ini sudah dibayar.';
    end if;
    update public.invoices set amount = v_amt where id = f.id;
    return f.id;
  end if;
  insert into public.invoices (tenancy_id, kind, parent_invoice_id, description, amount, due_date, status)
  values (r.tenancy_id, 'late_fee', r.id,
          'Denda telat sewa ' || to_char(r.period_start, 'DD/MM/YYYY') || '–' || to_char(r.period_end, 'DD/MM/YYYY'),
          v_amt, (now() at time zone 'Asia/Jakarta')::date, 'unpaid')
  returning id into v_id;
  return v_id;
end;
$$;

-- Remove an unpaid fee, with a reason the tenant could be shown.
create or replace function public.waive_late_fee(p_fee_id uuid, p_reason text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  f public.invoices;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa menghapus denda.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Tulis alasan denda dihapus.';
  end if;
  select * into f from public.invoices where id = p_fee_id and kind = 'late_fee' for update;
  if not found or f.status = 'void' then
    raise exception 'Denda tidak ditemukan.';
  end if;
  if exists (select 1 from public.payments where invoice_id = f.id and voided_at is null) then
    raise exception 'Denda ini sudah ada pembayarannya. Batalkan pembayarannya dulu.';
  end if;
  update public.invoices set status = 'void', void_reason = 'Denda dihapus: ' || trim(p_reason) where id = f.id;
end;
$$;

-- Deposit actually paid for a stay, following room moves back.
create or replace function public.deposit_paid(p_tenancy_id uuid)
returns bigint language sql stable security invoker set search_path = '' as $$
  with recursive chain as (
    select id, previous_tenancy_id from public.tenancies where id = p_tenancy_id
    union all
    select t.id, t.previous_tenancy_id from public.tenancies t join chain c on t.id = c.previous_tenancy_id
  )
  select least(coalesce(sum(p.amount), 0), (select deposit_amount from public.tenancies where id = p_tenancy_id))
    from public.invoices i
    join public.payments p on p.invoice_id = i.id and p.voided_at is null
   where i.kind = 'deposit' and i.tenancy_id in (select id from chain);
$$;

-- What a forced move-out on p_end_date would do, without doing it.
create or replace function public.force_move_out_quote(p_tenancy_id uuid, p_end_date date)
returns table (deposit bigint, debt bigint, covered bigint, refund bigint, still_owed bigint)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_dep  bigint;
  v_debt bigint;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa melihat ini.';
  end if;
  v_dep := public.deposit_paid(p_tenancy_id);
  select coalesce(sum(i.amount - coalesce((select sum(p.amount) from public.payments p
                                           where p.invoice_id = i.id and p.voided_at is null), 0)), 0)
    into v_debt
    from public.invoices i
   where i.tenancy_id = p_tenancy_id and i.status in ('unpaid', 'partial') and i.kind <> 'deposit'
     and not (i.kind = 'rent' and i.period_start >= p_end_date)
     and not (i.kind = 'late_fee' and exists (select 1 from public.invoices r
              where r.id = i.parent_invoice_id and r.period_start >= p_end_date));
  return query select v_dep, v_debt, least(v_dep, v_debt), v_dep - least(v_dep, v_debt), v_debt - least(v_dep, v_debt);
end;
$$;

create or replace function public.force_move_out(
  p_tenancy_id    uuid,
  p_end_date      date,
  p_reason        text,
  p_keys_returned boolean default true)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_t    public.tenancies;
  v_dep  bigint;
  v_left bigint;
  v_used bigint := 0;
  v_pay  bigint;
  b      record;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mencatat keluar paksa.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Tulis alasan keluar paksa.';
  end if;
  select * into v_t from public.tenancies where id = p_tenancy_id for update;
  if not found or v_t.status <> 'active' then
    raise exception 'Penghuni aktif tidak ditemukan.';
  end if;
  if p_end_date <= v_t.start_date then
    raise exception 'Tanggal keluar harus setelah tanggal masuk (%).', v_t.start_date;
  end if;
  if p_end_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal keluar tidak boleh di masa depan.';
  end if;

  v_dep  := public.deposit_paid(v_t.id);
  v_left := v_dep;

  -- Bills after leaving, their fees, and an unpaid deposit bill go away.
  update public.invoices set status = 'void', void_reason = 'Penghuni keluar paksa'
   where status = 'unpaid' and kind = 'late_fee'
     and parent_invoice_id in (select id from public.invoices
                               where tenancy_id = v_t.id and kind = 'rent' and period_start >= p_end_date);
  update public.invoices set status = 'void', void_reason = 'Penghuni keluar paksa'
   where tenancy_id = v_t.id and status = 'unpaid'
     and ((kind = 'rent' and period_start >= p_end_date) or kind = 'deposit');

  -- The deposit covers what's still owed, oldest first.
  for b in
    select i.id, i.amount - coalesce((select sum(p.amount) from public.payments p
                                      where p.invoice_id = i.id and p.voided_at is null), 0) as owed
      from public.invoices i
     where i.tenancy_id = v_t.id and i.status in ('unpaid', 'partial') and i.kind <> 'deposit'
     order by i.due_date, i.created_at
  loop
    exit when v_left <= 0;
    v_pay := least(v_left, b.owed);
    if v_pay > 0 then
      insert into public.payments (invoice_id, amount, paid_on, method, reference, recorded_by)
      values (b.id, v_pay, p_end_date, 'deposit', 'Potong deposit (keluar paksa)', auth.uid());
      v_left := v_left - v_pay;
      v_used := v_used + v_pay;
    end if;
  end loop;

  update public.tenancies
     set status                  = 'ended',
         ended_reason            = 'forced',
         deposit_amount          = v_dep,
         end_date                = p_end_date,
         deposit_returned_amount = v_left,
         deposit_returned_on     = p_end_date,
         deposit_deduction_note  = case when v_used > 0
                                     then 'Keluar paksa: ' || trim(p_reason) || '. Deposit dipakai untuk tagihan belum lunas.'
                                     else 'Keluar paksa: ' || trim(p_reason) end,
         keys_returned_on        = case when p_keys_returned then p_end_date end
   where id = v_t.id;
end;
$$;

revoke execute on function public.late_fee_amount(uuid), public.late_fee_status(),
  public.charge_late_fee(uuid), public.waive_late_fee(uuid, text), public.deposit_paid(uuid),
  public.force_move_out_quote(uuid, date), public.force_move_out(uuid, date, text, boolean)
  from public, anon;
grant execute on function public.late_fee_amount(uuid), public.late_fee_status(),
  public.charge_late_fee(uuid), public.waive_late_fee(uuid, text), public.deposit_paid(uuid),
  public.force_move_out_quote(uuid, date), public.force_move_out(uuid, date, text, boolean)
  to authenticated;
