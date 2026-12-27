-- 0069: a changed monthly fee, parking fee or vehicle also reaches rent bills
-- that are already made (up to a week ahead) but not due yet and not paid at
-- all. Before this it waited a month longer. Needs 0065.

-- The fees of one stay for a month starting on p_start; used for new bills
-- and for the refresh below, so both always agree.
create function public.rent_fees(p_tenancy_id uuid, p_start date, out amount bigint, out label text)
language plpgsql stable set search_path = '' as $$
declare
  v_park  bigint;
  v_cars  text;
begin
  select coalesce(sum(f.amount), 0),
         string_agg(f.name || ' Rp' || replace(to_char(f.amount, 'FM999,999,999'), ',', '.'), ', ' order by f.sort_order, f.created_at)
    into amount, label
  from public.tenancies t
  join public.monthly_fees f on f.property_id = t.property_id
  where t.id = p_tenancy_id and f.active
    and p_start >= f.starts_on
    and (f.all_rooms or exists (select 1 from public.monthly_fee_rooms fr where fr.fee_id = f.id and fr.room_id = t.room_id));

  select coalesce(sum(x.fee), 0),
         string_agg('Parkir ' || x.name || case when x.n > 1 then ' ' || x.n || 'x' else '' end
                    || ' Rp' || replace(to_char(x.fee, 'FM999,999,999'), ',', '.'), ', ' order by x.sort_order, x.name)
    into v_park, v_cars
  from (
    select y.name, y.sort_order, count(*) as n, sum(y.monthly_fee)::bigint as fee
      from public.tenancies t
      join public.property_settings s on s.property_id = t.property_id and s.has_parking
      join public.tenant_vehicles v on v.tenant_id = t.tenant_id and v.since <= p_start
      join public.vehicle_types y on y.id = v.type_id and y.monthly_fee > 0
     where t.id = p_tenancy_id
     group by y.id, y.name, y.sort_order
  ) x;
  amount := amount + v_park;
  label := nullif(concat_ws(', ', label, v_cars), '');
end;
$$;
revoke all on function public.rent_fees(uuid, date) from public, anon;
grant execute on function public.rent_fees(uuid, date) to authenticated;

create or replace function public.add_fees_to_rent()
returns trigger language plpgsql set search_path = '' as $$
declare
  r record;
begin
  if new.kind <> 'rent' or new.period_start is null then
    return new;
  end if;
  select * into r from public.rent_fees(new.tenancy_id, new.period_start);
  new.fees_amount := r.amount;
  new.fees_label := r.label;
  new.amount := new.amount + r.amount;
  return new;
end;
$$;

-- Brings the bills described above up to date, for one stay or the whole kos.
-- Returns how many changed. Staff may note vehicles, so they may call it too;
-- they still can't read or write a bill themselves.
create function public.refresh_rent_fees(p_tenancy_id uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    return 0;
  end if;
  update public.invoices i
     set amount = i.amount - i.fees_amount + r.amount, fees_amount = r.amount, fees_label = r.label
    from public.invoices j
    cross join lateral public.rent_fees(j.tenancy_id, j.period_start) r
   where i.id = j.id and j.property_id = public.current_property_id()
     and (p_tenancy_id is null or j.tenancy_id = p_tenancy_id)
     and j.kind = 'rent' and j.status = 'unpaid' and j.period_start is not null
     and j.due_date > (now() at time zone 'Asia/Jakarta')::date
     and not exists (select 1 from public.payments p where p.invoice_id = j.id and p.voided_at is null)
     and (r.amount <> j.fees_amount or r.label is distinct from j.fees_label);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.refresh_rent_fees(uuid) from public, anon;
grant execute on function public.refresh_rent_fees(uuid) to authenticated;
