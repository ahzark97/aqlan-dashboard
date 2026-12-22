-- 0028: rent discounts on a tenancy (docs/BILLING-OPTIONS-SPEC.md §3).
-- A discount covers rent months from_period..to_period: a percentage, a
-- rupiah amount off, or a fixed promo price. Only the biggest saving in a
-- month counts, compared with the first-month promo (intro_rate) too.
-- Bills keep the breakdown; only unpaid bills with no payment are recalculated.

create table if not exists public.rent_discounts (
  id          uuid primary key default gen_random_uuid(),
  tenancy_id  uuid not null references public.tenancies (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 60),
  kind        text not null check (kind in ('percent', 'amount', 'fixed_rate')),
  value       bigint not null check (value > 0),
  from_period integer not null check (from_period >= 1),
  to_period   integer not null check (to_period >= from_period and to_period - from_period < 36),
  source      text not null default 'manual' check (source in ('manual', 'campaign', 'prepay')),
  created_by  uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);
create index if not exists rent_discounts_tenancy_idx on public.rent_discounts (tenancy_id, from_period);

alter table public.rent_discounts enable row level security;
-- Owner only: staff don't see money.
drop policy if exists rent_discounts_owner_all on public.rent_discounts;
create policy rent_discounts_owner_all on public.rent_discounts
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.rent_discounts from anon;
grant select, insert, update, delete on public.rent_discounts to authenticated;

alter table public.invoices
  add column if not exists base_amount     bigint check (base_amount is null or base_amount > 0),
  add column if not exists discount_amount bigint not null default 0 check (discount_amount >= 0),
  add column if not exists discount_label  text;

-- Rent for month n of a tenancy after the best discount: (base, discount, label).
-- Runs with the caller's rights: bills and discounts are owner-only, and
-- the daily job runs as the database owner.
create or replace function public.rent_after_discount(p_tenancy_id uuid, p_n integer,
  out base bigint, out discount bigint, out label text)
language plpgsql stable set search_path = '' as $$
declare
  v_t      public.tenancies;
  v_intro  bigint;
  v_best   bigint := 0;
  v_label  text;
  d        record;
  v_save   bigint;
begin
  select * into v_t from public.tenancies where id = p_tenancy_id;
  if not found then
    base := null; discount := 0; label := null; return;
  end if;

  -- First-month promo saving, if month n is in it.
  v_intro := case when p_n <= v_t.intro_months and v_t.intro_rate is not null
                  then greatest(v_t.monthly_rate - v_t.intro_rate, 0) else 0 end;

  for d in
    select * from public.rent_discounts
    where tenancy_id = p_tenancy_id and p_n between from_period and to_period
  loop
    v_save := case d.kind
      when 'percent'    then round(v_t.monthly_rate * d.value / 100.0 / 1000) * 1000
      when 'amount'     then d.value
      when 'fixed_rate' then v_t.monthly_rate - d.value
    end;
    v_save := least(greatest(v_save, 0), v_t.monthly_rate - 1000);  -- a bill is never below Rp1.000
    if v_save > v_best then
      v_best := v_save;
      v_label := d.name;
    end if;
  end loop;

  if v_best > v_intro then
    base := v_t.monthly_rate; discount := v_best; label := v_label;
  else
    -- No discount beats the first-month promo: keep today's behaviour.
    base := public.rent_for_period(v_t, p_n); discount := 0; label := null;
  end if;
end;
$$;
revoke all on function public.rent_after_discount(uuid, integer) from public, anon;
grant execute on function public.rent_after_discount(uuid, integer) to authenticated;

-- Every new rent bill gets the discount, whichever code path creates it.
create or replace function public.apply_rent_discount()
returns trigger language plpgsql set search_path = '' as $$
declare
  r record;
begin
  if new.kind <> 'rent' or new.period_index is null then
    return new;
  end if;
  select * into r from public.rent_after_discount(new.tenancy_id, new.period_index);
  if r.base is null then
    return new;
  end if;
  if r.discount > 0 then
    new.base_amount := r.base;
    new.discount_amount := r.discount;
    new.discount_label := r.label;
    new.amount := r.base - r.discount;
  else
    new.base_amount := null;
    new.discount_amount := 0;
    new.discount_label := null;
  end if;
  return new;
end;
$$;

drop trigger if exists invoices_apply_rent_discount on public.invoices;
create trigger invoices_apply_rent_discount
  before insert on public.invoices
  for each row execute function public.apply_rent_discount();

-- Recalculate this tenancy's unpaid rent bills that have no payment yet.
-- Returns how many bills changed.
create or replace function public.recalc_rent_discounts(p_tenancy_id uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer := 0;
  i record;
  r record;
  v_amount bigint;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  for i in
    select inv.* from public.invoices inv
    where inv.tenancy_id = p_tenancy_id and inv.kind = 'rent' and inv.status = 'unpaid'
      and not exists (select 1 from public.payments p where p.invoice_id = inv.id and p.voided_at is null)
  loop
    select * into r from public.rent_after_discount(p_tenancy_id, i.period_index);
    v_amount := r.base - r.discount;
    if v_amount is distinct from i.amount or r.discount is distinct from i.discount_amount
       or r.label is distinct from i.discount_label then
      update public.invoices
         set amount = v_amount,
             base_amount = case when r.discount > 0 then r.base end,
             discount_amount = r.discount,
             discount_label = r.label
       where id = i.id;
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Owner only: add a discount and update the unpaid bills it covers.
create or replace function public.add_rent_discount(
  p_tenancy_id uuid, p_name text, p_kind text, p_value bigint, p_from integer, p_months integer)
returns integer language plpgsql set search_path = '' as $$
declare
  v_t public.tenancies;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  select * into v_t from public.tenancies where id = p_tenancy_id;
  if not found or v_t.status not in ('active', 'booked') then
    raise exception 'Penghuni tidak ditemukan.';
  end if;
  if p_months is null or p_months < 1 or p_months > 24 then
    raise exception 'Lama potongan harus 1–24 bulan.';
  end if;
  if p_kind = 'fixed_rate' and p_value >= v_t.monthly_rate then
    raise exception 'Harga promo harus di bawah sewa normal.';
  end if;
  if p_kind = 'amount' and p_value >= v_t.monthly_rate then
    raise exception 'Potongan harus lebih kecil dari sewa normal.';
  end if;
  if exists (
    select 1 from public.invoices i
    where i.tenancy_id = p_tenancy_id and i.kind = 'rent' and i.period_index = p_from
      and (i.status in ('paid', 'partial')
           or exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null))
  ) then
    raise exception 'Tagihan bulan itu sudah dibayar. Pilih bulan berikutnya.';
  end if;

  insert into public.rent_discounts (tenancy_id, name, kind, value, from_period, to_period)
  values (p_tenancy_id, trim(p_name), p_kind, p_value, p_from, p_from + p_months - 1);

  return public.recalc_rent_discounts(p_tenancy_id);
end;
$$;

-- Owner only: remove a discount; unpaid bills go back to the normal price.
create or replace function public.remove_rent_discount(p_id uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  v_tenancy uuid;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  delete from public.rent_discounts where id = p_id returning tenancy_id into v_tenancy;
  if v_tenancy is null then
    raise exception 'Potongan tidak ditemukan.';
  end if;
  return public.recalc_rent_discounts(v_tenancy);
end;
$$;

revoke all on function public.recalc_rent_discounts(uuid) from public, anon;
revoke all on function public.add_rent_discount(uuid, text, text, bigint, integer, integer) from public, anon;
revoke all on function public.remove_rent_discount(uuid) from public, anon;
grant execute on function public.recalc_rent_discounts(uuid) to authenticated;
grant execute on function public.add_rent_discount(uuid, text, text, bigint, integer, integer) to authenticated;
grant execute on function public.remove_rent_discount(uuid) to authenticated;

-- The bill list shows the breakdown.
create or replace view public.invoice_overview with (security_invoker = true) as
select i.id, i.kind, i.period_index, i.period_start, i.period_end, i.description,
       i.amount, i.due_date, i.status,
       case when i.status = 'paid' then 'Lunas'
            when i.status = 'void' then 'Batal'
            when (now() at time zone 'Asia/Jakarta')::date > i.due_date then 'Terlambat'
            when i.status = 'partial' then 'Kurang bayar'
            else 'Belum bayar' end as status_label,
       coalesce(p.paid, 0)            as paid_amount,
       i.amount - coalesce(p.paid, 0) as remaining,
       case when i.status in ('unpaid', 'partial')
            then greatest(0, (now() at time zone 'Asia/Jakarta')::date - i.due_date)
            else 0 end as days_late,
       i.status in ('unpaid', 'partial')
         and (now() at time zone 'Asia/Jakarta')::date > i.due_date + s.overdue_grace_days
         as needs_alert,
       t.id          as tenancy_id,
       t.occupant_type,
       r.code        as room_code,
       tn.full_name  as tenant_name,
       tn.whatsapp,
       i.base_amount,
       i.discount_amount,
       i.discount_label
from public.invoices i
join public.tenancies t  on t.id = i.tenancy_id
join public.rooms     r  on r.id = t.room_id
join public.tenants   tn on tn.id = t.tenant_id
cross join public.property_settings s
left join lateral (
  select sum(amount) as paid from public.payments
  where invoice_id = i.id and voided_at is null
) p on true;
