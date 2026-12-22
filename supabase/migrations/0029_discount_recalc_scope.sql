-- 0029: discount recalculation only touches bills in the discount's months,
-- and never a bill that had no discount and still gets none (so a bill whose
-- amount was set another way keeps it).

drop function if exists public.recalc_rent_discounts(uuid);

create or replace function public.recalc_rent_discounts(p_tenancy_id uuid, p_from integer, p_to integer)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer := 0;
  i record;
  r record;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  for i in
    select inv.* from public.invoices inv
    where inv.tenancy_id = p_tenancy_id and inv.kind = 'rent' and inv.status = 'unpaid'
      and inv.period_index between p_from and p_to
      and not exists (select 1 from public.payments p where p.invoice_id = inv.id and p.voided_at is null)
  loop
    select * into r from public.rent_after_discount(p_tenancy_id, i.period_index);
    continue when r.discount = 0 and i.discount_amount = 0;
    continue when r.discount = i.discount_amount and r.label is not distinct from i.discount_label
              and r.base - r.discount = i.amount;
    update public.invoices
       set amount = r.base - r.discount,
           base_amount = case when r.discount > 0 then r.base end,
           discount_amount = r.discount,
           discount_label = r.label
     where id = i.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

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
  return public.recalc_rent_discounts(p_tenancy_id, p_from, p_from + p_months - 1);
end;
$$;

create or replace function public.remove_rent_discount(p_id uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  d public.rent_discounts;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  delete from public.rent_discounts where id = p_id returning * into d;
  if d.id is null then
    raise exception 'Potongan tidak ditemukan.';
  end if;
  return public.recalc_rent_discounts(d.tenancy_id, d.from_period, d.to_period);
end;
$$;

revoke all on function public.recalc_rent_discounts(uuid, integer, integer) from public, anon;
grant execute on function public.recalc_rent_discounts(uuid, integer, integer) to authenticated;
