-- 0088: what staff read when they may not see the money. Only adds; 0089 closes
-- the tables themselves, once the app that uses these is live.
--
-- Two views with the same columns as the tables behind them, but every amount
-- and bank detail is empty. They run as the database (so 0089 can close the
-- tables) and check for themselves who is asking. Read only.
-- A new column with an amount in it: add it here as null, never as itself.

create view public.stays with (security_barrier = true) as
  select t.id, t.property_id, t.tenant_id, t.room_id, t.occupant_type, t.husband_name, t.status,
         t.start_date, t.end_date, t.billing_start, t.notice_given_on, t.previous_tenancy_id,
         t.keys_given, t.keys_returned_on, t.notes, t.tenant_gender, t.rent_months, t.household, t.intro_months, t.created_at,
         null::bigint as monthly_rate, null::bigint as intro_rate, null::bigint as deposit_amount,
         null::bigint as deposit_returned_amount, null::text as deposit_deduction_note
    from public.tenancies t
   where t.property_id = (select public.current_property_id()) and (select public.sees_tenants());

create view public.kos_info with (security_barrier = true) as
  select s.id, s.property_id, s.property_name, s.property_address, s.business_category, s.kos_types, s.opening_date,
         s.latitude, s.longitude, s.logo_path, s.room_size, s.house_rules, s.other_doc_label,
         s.caretaker_name, s.caretaker_phone, s.ac_service_months, s.ac_technician_name, s.ac_technician_phone,
         s.has_parking, s.vehicles_per_tenant, s.rent_months, s.renew_days, s.reports_on,
         -- What staff ask a guest for when they note one.
         s.guest_fee_per_night, s.relative_day_rate_one, s.relative_day_rate_two,
         null::bigint as rate_single, null::bigint as rate_putra, null::bigint as rate_couple,
         null::bigint as security_deposit_amount, null::bigint as booking_dp_amount,
         null::text as bank_name, null::text as bank_account_number, null::text as bank_account_holder
    from public.property_settings s
   where s.property_id = (select public.current_property_id()) and (select public.is_staff());

-- Views get every right by default, and these could be written through.
revoke all on public.stays, public.kos_info from public, anon, authenticated;
grant select on public.stays, public.kos_info to authenticated;

-- Notes and the husband's name are all staff may change in a stay (0086).
create function public.note_stay(p_tenancy_id uuid, p_husband_name text, p_notes text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.sees_tenants() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  update public.tenancies
     set husband_name = case when occupant_type = 'married_couple' then nullif(btrim(p_husband_name), '') end,
         notes = nullif(btrim(p_notes), '')
   where id = p_tenancy_id and property_id = public.current_property_id() and status in ('active', 'booked');
  if not found then
    raise exception 'Data sewa tidak ditemukan.';
  end if;
end;
$$;
revoke all on function public.note_stay(uuid, text, text) from public, anon;
grant execute on function public.note_stay(uuid, text, text) to authenticated;

-- Checking in a booking is staff work, so it no longer reads the stay with the
-- rights of who asks. Same rules as before, now written out: own kos, not a
-- cleaner, and a plan that still runs.
create or replace function public.check_in(p_tenancy_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_t     public.tenancies;
begin
  if not public.sees_tenants() then
    raise exception 'Not allowed';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;

  select * into v_t from public.tenancies
   where id = p_tenancy_id and property_id = public.current_property_id() for update;
  if not found or v_t.status <> 'booked' then
    raise exception 'Hanya pesanan (dipesan) yang bisa check-in.';
  end if;
  if v_t.start_date > v_today + 7 then
    raise exception 'Check-in paling cepat 7 hari sebelum tanggal masuk (%).', v_t.start_date;
  end if;
  if exists (select 1 from public.tenancies
             where room_id = v_t.room_id and status = 'active') then
    raise exception 'Kamar ini masih ditempati penghuni lain.';
  end if;

  update public.tenancies set status = 'active' where id = v_t.id;
end;
$$;
revoke all on function public.check_in(uuid) from public, anon;
grant execute on function public.check_in(uuid) to authenticated;

-- Vehicles: the parking rules come from the views, so staff can keep noting them.
create or replace function public.set_tenant_vehicles(p_tenant_id uuid, p_rows jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_kos  uuid := public.current_property_id();
  v_set  record;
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
  select vehicles_per_tenant into v_set from public.kos_info where property_id = v_kos;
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
           select 1 from public.stays t where t.tenant_id = v.tenant_id
              and (t.status = 'active' or (t.status = 'booked' and not exists (
                select 1 from public.stays a where a.room_id = t.room_id and a.status = 'active')))))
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
