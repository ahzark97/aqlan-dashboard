-- 0030: one promo for every current tenant at once (spec §3, "promo untuk
-- semua penghuni"). Each tenant gets their own discount row (source
-- 'campaign'), starting with their first rent bill due on or after p_start,
-- so it can be removed one by one. Tenants whose bill that month is already
-- paid are skipped. Returns the number of tenants who got it.
create or replace function public.add_rent_discount_campaign(
  p_name text, p_kind text, p_value bigint, p_start date, p_months integer)
returns integer language plpgsql set search_path = '' as $$
declare
  t public.tenancies;
  v_n integer;
  v_count integer := 0;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  if p_months is null or p_months < 1 or p_months > 24 then
    raise exception 'Lama potongan harus 1–24 bulan.';
  end if;
  if p_kind not in ('percent', 'amount', 'fixed_rate') or p_value is null or p_value <= 0
     or (p_kind = 'percent' and p_value > 90) then
    raise exception 'Potongan tidak valid.';
  end if;
  if p_start is null or p_start < (now() at time zone 'Asia/Jakarta')::date - 31
     or p_start > (now() at time zone 'Asia/Jakarta')::date + 366 then
    raise exception 'Pilih tanggal mulai dalam setahun ke depan.';
  end if;

  for t in select * from public.tenancies where status in ('active', 'booked') loop
    -- Skip where the promo would be the whole rent or more.
    continue when p_kind in ('amount', 'fixed_rate') and p_value >= t.monthly_rate;
    -- First period starting on or after p_start.
    v_n := 1;
    while public.period_start(t, v_n) < p_start and v_n < 600 loop
      v_n := v_n + 1;
    end loop;
    continue when exists (
      select 1 from public.invoices i
      where i.tenancy_id = t.id and i.kind = 'rent' and i.period_index = v_n
        and (i.status in ('paid', 'partial')
             or exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null))
    );
    insert into public.rent_discounts (tenancy_id, name, kind, value, from_period, to_period, source)
    values (t.id, trim(p_name), p_kind, p_value, v_n, v_n + p_months - 1, 'campaign');
    perform public.recalc_rent_discounts(t.id, v_n, v_n + p_months - 1);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.add_rent_discount_campaign(text, text, bigint, date, integer) from public, anon;
grant execute on function public.add_rent_discount_campaign(text, text, bigint, date, integer) to authenticated;
