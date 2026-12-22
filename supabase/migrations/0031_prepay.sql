-- 0031: pay N months ahead (spec §3). The owner sets discount rules
-- (e.g. 6 months -5%). Recording a prepayment creates the N rent bills now,
-- applies the rule as a discount (bigger discount still wins), and records
-- one payment per bill. Prepaid money is not refunded on early move-out
-- (owner decision 2026-12-22); the app says so before confirming.

create table if not exists public.prepay_rules (
  months smallint primary key check (months between 2 and 24),
  kind   text not null check (kind in ('percent', 'amount')),
  value  bigint not null check (value > 0),
  check (kind <> 'percent' or value <= 90)
);
alter table public.prepay_rules enable row level security;
drop policy if exists prepay_rules_owner_all on public.prepay_rules;
create policy prepay_rules_owner_all on public.prepay_rules
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.prepay_rules from anon;
grant select, insert, update, delete on public.prepay_rules to authenticated;

-- Shared steps: discount row + bills for months n0..n0+N-1. Returns n0.
create or replace function public.prepay_prepare(p_tenancy_id uuid, p_months integer)
returns integer language plpgsql set search_path = '' as $$
declare
  v_t    public.tenancies;
  v_n0   integer;
  v_last integer;
  v_rule public.prepay_rules;
  n      integer;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mencatat bayar di muka.';
  end if;
  if p_months is null or p_months < 2 or p_months > 24 then
    raise exception 'Bayar di muka 2–24 bulan.';
  end if;
  select * into v_t from public.tenancies where id = p_tenancy_id for update;
  if not found or v_t.status <> 'active' then
    raise exception 'Bayar di muka hanya untuk penghuni yang sedang tinggal.';
  end if;
  if exists (select 1 from public.invoices i
             where i.tenancy_id = v_t.id and i.kind = 'rent' and i.status = 'partial') then
    raise exception 'Selesaikan dulu tagihan sewa yang kurang bayar.';
  end if;

  -- Start right after the last month with any payment.
  select coalesce(max(i.period_index), 0) + 1 into v_n0
    from public.invoices i
   where i.tenancy_id = v_t.id and i.kind = 'rent' and i.status <> 'void'
     and (i.status = 'paid'
          or exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null));
  v_last := v_n0 + p_months - 1;
  if v_t.end_date is not null and public.period_start(v_t, v_last) >= v_t.end_date then
    raise exception 'Lama bayar di muka melewati tanggal keluar penghuni.';
  end if;

  select * into v_rule from public.prepay_rules where months = p_months;
  if found then
    insert into public.rent_discounts (tenancy_id, name, kind, value, from_period, to_period, source)
    values (v_t.id, 'Bayar ' || p_months || ' bulan di muka', v_rule.kind, v_rule.value, v_n0, v_last, 'prepay');
  end if;

  for n in v_n0..v_last loop
    insert into public.invoices
      (tenancy_id, kind, period_index, period_start, period_end, amount, due_date)
    values
      (v_t.id, 'rent', n, public.period_start(v_t, n), public.period_start(v_t, n + 1) - 1,
       public.rent_for_period(v_t, n), public.period_start(v_t, n))
    on conflict do nothing;
  end loop;
  perform public.recalc_rent_discounts(v_t.id, v_n0, v_last);
  return v_n0;
end;
$$;

-- Preview without saving: what N months ahead would cost.
create or replace function public.prepay_quote(p_tenancy_id uuid, p_months integer,
  out first_due date, out last_due date, out normal bigint, out discount bigint, out total bigint)
language plpgsql set search_path = '' as $$
declare
  v_n0 integer;
begin
  begin
    v_n0 := public.prepay_prepare(p_tenancy_id, p_months);
    select min(i.due_date), max(i.due_date),
           sum(coalesce(i.base_amount, i.amount)), sum(i.discount_amount), sum(i.amount)
      into first_due, last_due, normal, discount, total
      from public.invoices i
     where i.tenancy_id = p_tenancy_id and i.kind = 'rent' and i.status <> 'void'
       and i.period_index between v_n0 and v_n0 + p_months - 1;
    -- Undo everything above; the values stay in the out parameters.
    raise exception using errcode = 'P0099', message = 'quote';
  exception when sqlstate 'P0099' then
    null;
  end;
end;
$$;

-- Record it: bills created, discount applied, every bill marked paid.
create or replace function public.record_prepayment(p_tenancy_id uuid, p_months integer,
  p_paid_on date, p_reference text default null)
returns bigint language plpgsql set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_n0    integer;
  v_total bigint := 0;
  i       record;
begin
  if p_paid_on is null or p_paid_on > v_today or p_paid_on < v_today - 62 then
    raise exception 'Tanggal transfer tidak boleh di masa depan atau lebih dari 2 bulan lalu.';
  end if;
  v_n0 := public.prepay_prepare(p_tenancy_id, p_months);
  for i in
    select inv.* from public.invoices inv
    where inv.tenancy_id = p_tenancy_id and inv.kind = 'rent' and inv.status = 'unpaid'
      and inv.period_index between v_n0 and v_n0 + p_months - 1
    order by inv.period_index
  loop
    insert into public.payments (invoice_id, amount, paid_on, reference)
    values (i.id, i.amount, p_paid_on,
            left('Bayar ' || p_months || ' bulan di muka' || coalesce(' · ' || nullif(trim(p_reference), ''), ''), 200));
    v_total := v_total + i.amount;
  end loop;
  return v_total;
end;
$$;

-- prepay_prepare is owner-checked; the two functions below call it with the caller's rights.
revoke all on function public.prepay_prepare(uuid, integer) from public, anon;
grant execute on function public.prepay_prepare(uuid, integer) to authenticated;
revoke all on function public.prepay_quote(uuid, integer) from public, anon;
revoke all on function public.record_prepayment(uuid, integer, date, text) from public, anon;
grant execute on function public.prepay_quote(uuid, integer) to authenticated;
grant execute on function public.record_prepayment(uuid, integer, date, text) to authenticated;
