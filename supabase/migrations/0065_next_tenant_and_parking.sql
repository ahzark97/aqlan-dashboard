-- 0065: book a room before it is empty, and tenants' vehicles with parking
-- rules per kos. Needs 0058.

-- 1. The next tenant ---------------------------------------------------------
-- A room could already hold one tenant living there and one booking (0001).
-- This keeps their dates apart: the booking starts on or after the planned
-- move-out, there is one booking per room, and the plan can't move past it.
create function private.keep_stays_apart()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_other public.tenancies;
begin
  if new.status not in ('active', 'booked') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.status = old.status and new.room_id = old.room_id
     and new.start_date = old.start_date and new.end_date is not distinct from old.end_date then
    return new;
  end if;
  perform 1 from public.rooms where id = new.room_id for update;  -- one at a time per room

  if new.status = 'booked' then
    if exists (select 1 from public.tenancies where room_id = new.room_id and status = 'booked' and id <> new.id) then
      raise exception 'Kamar ini sudah dipesan penghuni lain.';
    end if;
    select * into v_other from public.tenancies where room_id = new.room_id and status = 'active' and id <> new.id;
    if found and v_other.end_date is null then
      raise exception 'Kamar ini masih ditempati. Isi rencana keluar penghuninya dulu.';
    elsif found and new.start_date < v_other.end_date then
      raise exception 'Kamar ini baru kosong %. Pilih tanggal masuk mulai hari itu.', to_char(v_other.end_date, 'DD-MM-YYYY');
    end if;
  else
    select * into v_other from public.tenancies where room_id = new.room_id and status = 'booked' and id <> new.id;
    if found and (new.end_date is null or new.end_date > v_other.start_date) then
      raise exception 'Kamar ini sudah dipesan mulai %. Ubah atau batalkan pesanan itu dulu.', to_char(v_other.start_date, 'DD-MM-YYYY');
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.keep_stays_apart() from public, anon, authenticated;
create trigger tenancies_keep_apart before insert or update of status, room_id, start_date, end_date on public.tenancies
  for each row execute function private.keep_stays_apart();

-- 2. Parking rules -----------------------------------------------------------
alter table public.property_settings
  add column has_parking boolean not null default true,
  add column vehicles_per_tenant smallint check (vehicles_per_tenant between 1 and 20);  -- null = no limit

-- What may park here: each kos names its own kinds, with a monthly fee
-- (0 = free) and a number of places (null = no limit).
create table public.vehicle_types (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  name        text not null check (char_length(name) between 2 and 30 and name !~ ','),
  monthly_fee bigint not null default 0 check (monthly_fee between 0 and 10000000),
  places      smallint check (places between 0 and 999),
  sort_order  smallint not null default 0,
  created_at  timestamptz not null default now()
);
create unique index vehicle_types_name_key on public.vehicle_types (property_id, lower(btrim(name)));

create table public.tenant_vehicles (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  type_id     uuid references public.vehicle_types (id) on delete set null,
  kind        text not null check (char_length(kind) between 1 and 30),  -- the kind's name, kept if the kind is removed
  plate       text check (char_length(plate) <= 15),
  note        text check (char_length(note) <= 60),
  since       date not null default (now() at time zone 'Asia/Jakarta')::date,
  created_at  timestamptz not null default now()
);
create index tenant_vehicles_tenant_idx on public.tenant_vehicles (tenant_id);
create index tenant_vehicles_type_idx on public.tenant_vehicles (type_id);
create index tenant_vehicles_property_idx on public.tenant_vehicles (property_id);

do $do$
declare t text;
begin
  foreach t in array array['vehicle_types', 'tenant_vehicles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_kos_only on public.%I as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()))', t);
    execute format('create policy plan_active_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_write()))', t);
    execute format('create policy plan_active_update on public.%I as restrictive for update to authenticated using (true) with check ((select public.can_write()))', t);
    execute format('create policy plan_active_delete on public.%I as restrictive for delete to authenticated using ((select public.can_write()))', t);
  end loop;
end $do$;
-- Only owners set the rules; staff may note a tenant's vehicle, as with the
-- other tenant details.
create policy vehicle_types_select on public.vehicle_types for select to authenticated using ((select public.is_staff()));
create policy vehicle_types_owner_write on public.vehicle_types for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy tenant_vehicles_staff on public.tenant_vehicles for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create trigger zz_same_kos before insert or update on public.vehicle_types for each row execute function private.same_kos_only();
create trigger zz_same_kos before insert or update on public.tenant_vehicles for each row
  execute function private.same_kos_only('tenant_id', 'tenants', 'type_id', 'vehicle_types');

-- Every kos starts with the two usual kinds, free and without a limit.
create function private.first_vehicle_types()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.vehicle_types (property_id, name, sort_order)
  values (new.property_id, 'Motor', 10), (new.property_id, 'Mobil', 20) on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.first_vehicle_types() from public, anon, authenticated;
create trigger property_settings_vehicle_types after insert on public.property_settings
  for each row execute function private.first_vehicle_types();
insert into public.vehicle_types (property_id, name, sort_order)
select s.property_id, v.name, v.n from public.property_settings s, (values ('Motor', 10), ('Mobil', 20)) v (name, n);

-- Saves all of one tenant's vehicles at once, and keeps to the kos's rules.
-- p_rows: [{"id", "type_id", "plate", "note"}]; what isn't in it is removed.
create function public.set_tenant_vehicles(p_tenant_id uuid, p_rows jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_kos  uuid := public.current_property_id();
  v_set  public.property_settings;
  v_row  jsonb;
  v_old  public.tenant_vehicles;
  v_type public.vehicle_types;
  v_kept uuid[];
  v_new  boolean;
begin
  if not public.is_staff() then
    raise exception 'Tidak diizinkan.';
  end if;
  p_rows := coalesce(p_rows, '[]'::jsonb);
  perform pg_advisory_xact_lock(hashtextextended('parkir:' || v_kos::text, 0));
  select * into v_set from public.property_settings where property_id = v_kos;
  select coalesce(array_agg((r ->> 'id')::uuid) filter (where r ->> 'id' is not null), '{}') into v_kept from jsonb_array_elements(p_rows) r;
  delete from public.tenant_vehicles where tenant_id = p_tenant_id and id <> all (v_kept);

  if v_set.vehicles_per_tenant is not null and jsonb_array_length(p_rows) > v_set.vehicles_per_tenant
     and jsonb_array_length(p_rows) > (select count(*) from public.tenant_vehicles where tenant_id = p_tenant_id) then
    raise exception 'Paling banyak % kendaraan per penghuni.', v_set.vehicles_per_tenant;
  end if;

  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_old := null;
    select * into v_old from public.tenant_vehicles where id = (v_row ->> 'id')::uuid and tenant_id = p_tenant_id;
    v_type := null;
    select * into v_type from public.vehicle_types where id = (v_row ->> 'type_id')::uuid;
    if v_type.id is null and (v_old.id is null or v_old.type_id is not null) then
      raise exception 'Pilih jenis kendaraan.';
    end if;
    v_new := v_type.id is not null and v_old.type_id is distinct from v_type.id;
    if v_new and v_type.places is not null and v_type.places <= (
      -- People living here, and bookings for rooms nobody lives in.
      select count(*) from public.tenant_vehicles v
       where v.type_id = v_type.id and v.id is distinct from v_old.id
         and (v.tenant_id = p_tenant_id or exists (
           select 1 from public.tenancies t where t.tenant_id = v.tenant_id
              and (t.status = 'active' or (t.status = 'booked' and not exists (
                select 1 from public.tenancies a where a.room_id = t.room_id and a.status = 'active')))))
    ) then
      raise exception 'Tempat parkir % sudah penuh (%).', v_type.name, v_type.places;
    end if;
    if v_old.id is null then
      insert into public.tenant_vehicles (tenant_id, type_id, kind, plate, note)
      values (p_tenant_id, v_type.id, v_type.name, nullif(upper(btrim(v_row ->> 'plate')), ''), nullif(btrim(v_row ->> 'note'), ''));
    else
      update public.tenant_vehicles
         set type_id = v_type.id, kind = coalesce(v_type.name, v_old.kind),
             plate = nullif(upper(btrim(v_row ->> 'plate')), ''), note = nullif(btrim(v_row ->> 'note'), '')
       where id = v_old.id;
    end if;
  end loop;
end;
$$;
revoke all on function public.set_tenant_vehicles(uuid, jsonb) from public, anon;
grant execute on function public.set_tenant_vehicles(uuid, jsonb) to authenticated;

-- The parking rules, saved together. p_types: [{"id", "name", "fee", "places"}].
create function public.set_parking(p_on boolean, p_per_tenant integer, p_types jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_row jsonb;
  v_n   integer := 0;
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.property_settings set has_parking = p_on, vehicles_per_tenant = p_per_tenant
   where property_id = public.current_property_id();
  delete from public.vehicle_types
   where id <> all (select (r ->> 'id')::uuid from jsonb_array_elements(p_types) r where r ->> 'id' is not null);
  for v_row in select * from jsonb_array_elements(p_types) loop
    v_n := v_n + 10;
    if v_row ->> 'id' is null then
      insert into public.vehicle_types (name, monthly_fee, places, sort_order)
      values (btrim(v_row ->> 'name'), (v_row ->> 'fee')::bigint, (v_row ->> 'places')::smallint, v_n);
    else
      update public.vehicle_types
         set name = btrim(v_row ->> 'name'), monthly_fee = (v_row ->> 'fee')::bigint, places = (v_row ->> 'places')::smallint, sort_order = v_n
       where id = (v_row ->> 'id')::uuid;
      update public.tenant_vehicles set kind = btrim(v_row ->> 'name') where type_id = (v_row ->> 'id')::uuid and kind <> btrim(v_row ->> 'name');
    end if;
  end loop;
end;
$$;
revoke all on function public.set_parking(boolean, integer, jsonb) from public, anon;
grant execute on function public.set_parking(boolean, integer, jsonb) to authenticated;

-- 3. Parking goes on the rent bill, like the other monthly fees (0054) --------
create or replace function public.add_fees_to_rent()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_sum   bigint;
  v_label text;
  v_park  bigint;
  v_cars  text;
begin
  if new.kind <> 'rent' or new.period_start is null then
    return new;
  end if;
  select coalesce(sum(f.amount), 0),
         string_agg(f.name || ' Rp' || replace(to_char(f.amount, 'FM999,999,999'), ',', '.'), ', ' order by f.sort_order, f.created_at)
    into v_sum, v_label
  from public.monthly_fees f
  join public.tenancies t on t.id = new.tenancy_id
  where f.property_id = new.property_id and f.active
    and new.period_start >= f.starts_on
    and (f.all_rooms or exists (select 1 from public.monthly_fee_rooms fr where fr.fee_id = f.id and fr.room_id = t.room_id));

  select coalesce(sum(x.fee), 0),
         string_agg('Parkir ' || x.name || case when x.n > 1 then ' ' || x.n || 'x' else '' end
                    || ' Rp' || replace(to_char(x.fee, 'FM999,999,999'), ',', '.'), ', ' order by x.sort_order, x.name)
    into v_park, v_cars
  from (
    select y.name, y.sort_order, count(*) as n, sum(y.monthly_fee)::bigint as fee
      from public.tenancies t
      join public.property_settings s on s.property_id = t.property_id and s.has_parking
      join public.tenant_vehicles v on v.tenant_id = t.tenant_id and v.since <= new.period_start
      join public.vehicle_types y on y.id = v.type_id and y.monthly_fee > 0
     where t.id = new.tenancy_id
     group by y.id, y.name, y.sort_order
  ) x;

  new.fees_amount := v_sum + v_park;
  new.fees_label := nullif(concat_ws(', ', v_label, v_cars), '');
  new.amount := new.amount + v_sum + v_park;
  return new;
end;
$$;
