-- 0099: switching between properties and adding one (docs/JURAGAN-SPEC.md,
-- step 2). Additive: the app from before works on.

-- What a new property starts with. Taken out of create_kos(), which had it inside.
create function private.fill_new_kos(p_kos uuid, p_name text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.property_settings (property_id, property_name, alert_emails)
  values (p_kos, p_name, coalesce((select array[u.email::text] from auth.users u where u.id = p_user and u.email is not null), '{}'));
  insert into public.document_requirements (property_id, occupant_type, doc_key, level)
  select p_kos, o::public.occupant_type, k, l from (values
    ('single', 'ktp_tenant', 'required'), ('single', 'other', 'off'),
    ('married_couple', 'ktp_tenant', 'required'), ('married_couple', 'ktp_husband', 'required'),
    ('married_couple', 'marriage_proof', 'required'), ('married_couple', 'other', 'off')) v(o, k, l);
  insert into public.expense_categories (property_id, name, builtin, sort_order)
  select p_kos, n, b::public.expense_category, s from (values
    ('Listrik gedung', 'listrik_gedung', 10), ('Air PAM', 'air_pam', 20), ('Internet', 'internet', 30),
    ('Gaji penjaga', 'gaji_penjaga', 40), ('Layanan online', 'layanan_online', 50), ('Komisi agen', 'komisi', 60),
    ('Perawatan gedung', 'perawatan', 70), ('Lainnya', 'lainnya', 900)) v(n, b, s);
  insert into public.facility_types (property_id, name, name_en, per_room, sort_order)
  select p_kos, n, e, r, s from (values
    ('Tempat tidur', 'Bed frame', true, 10), ('Kasur', 'Mattress', true, 20), ('Lemari', 'Wardrobe', true, 30),
    ('Meja', 'Desk', true, 40), ('Kursi', 'Chair', true, 50), ('AC', 'Air conditioner', true, 60),
    ('Kulkas bersama', 'Shared fridge', false, 90), ('Router WiFi', 'WiFi router', false, 91), ('CCTV', 'CCTV', false, 92)) v(n, e, r, s);
end;
$$;
revoke all on function private.fill_new_kos(uuid, text, uuid) from public, anon, authenticated;

create or replace function public.create_kos(p_kos_name text, p_full_name text, p_trial boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_kos uuid;
  v_name text := btrim(coalesce(p_kos_name, ''));
  v_full text := btrim(coalesce(p_full_name, ''));
begin
  if v_user is null then
    raise exception 'Not allowed';
  end if;
  if char_length(v_name) not between 2 and 60 then
    raise exception 'Isi nama kos (2 sampai 60 huruf).';
  end if;
  if char_length(v_full) not between 2 and 60 then
    raise exception 'Isi nama Anda (2 sampai 60 huruf).';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 58));  -- a double tap makes one kos
  if exists (select 1 from public.profiles where id = v_user) then
    raise exception 'Akun ini sudah punya kos.';
  end if;

  insert into public.properties (created_by) values (v_user) returning id into v_kos;
  insert into public.subscriptions (property_id, plan, let_in_at, trial_until)
  values (v_kos, case when p_trial then 'pro' else 'free' end, case when not (select h.hold from private.signup_hold h) then now() end,
          case when p_trial and not (select h.hold from private.signup_hold h) then (now() at time zone 'Asia/Jakarta')::date + 14 end);
  insert into public.profiles (id, full_name, role, property_id) values (v_user, v_full, 'owner', v_kos);
  perform private.fill_new_kos(v_kos, v_name, v_user);
  insert into private.notices (property_id, kind, key) select p.id, 'signup', v_kos::text from public.properties p where p.founding;
  return v_kos;
end;
$$;

-- May this person add a property? For now only accounts that have Juragan for
-- free: paying for several properties at once is step 3.
create function private.may_add_property()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select private.second_step_ok()) and exists (
    select 1 from private.people p join public.subscriptions s on s.property_id = p.property_id
     where p.id = (select auth.uid()) and p.active and p.role = 'owner' and s.comped and s.plan = 'juragan');
$$;
revoke all on function private.may_add_property() from public, anon, authenticated;

create function public.add_property(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_kos uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_user is null or not private.may_add_property() then
    raise exception 'Beberapa properti dalam satu akun ada di paket Juragan.' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 60 then
    raise exception 'Isi nama properti (2 sampai 60 huruf).';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 58));
  if exists (select 1 from private.people p join public.property_settings s on s.property_id = p.property_id
              where p.id = v_user and p.active and p.role = 'owner' and lower(s.property_name) = lower(v_name)) then
    raise exception 'Anda sudah punya properti dengan nama ini.';  -- also a double tap
  end if;
  if (select count(*) from private.people p where p.id = v_user and p.active and p.role = 'owner') >= 8 then
    raise exception 'Satu akun memuat paling banyak 8 properti.';
  end if;
  insert into public.properties (created_by) values (v_user) returning id into v_kos;
  insert into public.subscriptions (property_id, plan, comped, let_in_at) values (v_kos, 'juragan', true, now());
  insert into private.memberships (person, property_id, role) values (v_user, v_kos, 'owner');
  perform private.fill_new_kos(v_kos, v_name, v_user);
  return v_kos;
end;
$$;

-- Everything the app's frame needs in one trip: who is asking and with which
-- role at the property on screen (null when they don't belong there), and every
-- property they can switch to.
create function public.my_places()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null or not (select private.second_step_ok()) then null else jsonb_build_object(
    'me', (select jsonb_build_object('property', m.property_id, 'full_name', m.full_name, 'role', m.role, 'staff_role', m.staff_role, 'sees_finance', m.sees_finance) from private.me() m),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', p.property_id, 'name', s.property_name, 'category', s.business_category, 'role', p.role, 'staff_role', p.staff_role)
                                       order by p.property_id <> (select h.property_id from public.profiles h where h.id = p.id), p.created_at, p.property_id)
                        from private.people p join public.property_settings s on s.property_id = p.property_id where p.id = auth.uid() and p.active), '[]'::jsonb),
    'may_add', private.may_add_property() and (select count(*) from private.people p where p.id = auth.uid() and p.active and p.role = 'owner') < 8) end;
$$;
revoke all on function public.add_property(text), public.my_places() from public, anon;
grant execute on function public.add_property(text), public.my_places() to authenticated;

-- Files ----------------------------------------------------------------------
-- Every file sits in its property's folder. What someone may do with it follows
-- from their role at that property, so it can't depend on whether the storage
-- service passes on which property is on screen.
create function private.kos_can_write(p_kos uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.comped or s.plan = 'free' or s.let_in_at is null
           or greatest(s.trial_until, s.paid_until) >= (now() at time zone 'Asia/Jakarta')::date
    from public.subscriptions s where s.property_id = p_kos), false);
$$;
create or replace function public.can_write()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.kos_can_write((select public.current_property_id()));
$$;
-- Older files of the founding kos have no folder of their own.
create function private.file_kos(p_name text)
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce((select p.id from public.properties p where p.id::text = split_part(p_name, '/', 1)), (select p.id from public.properties p where p.founding));
$$;
revoke all on function private.kos_can_write(uuid), private.file_kos(text) from public, anon, authenticated;

-- 'owner', 'admin', 'staff', or null: not theirs.
create function public.file_role(p_name text)
returns text language sql stable security definer set search_path = '' as $$
  select case when p.role = 'owner' then 'owner' when p.staff_role = 'admin' then 'admin' else 'staff' end
    from private.people p where p.id = (select auth.uid()) and p.active and p.property_id = private.file_kos(p_name) and (select private.second_step_ok());
$$;
create function public.file_can_write(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.file_role(p_name) is not null and private.kos_can_write(private.file_kos(p_name));
$$;
create or replace function public.is_own_file(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.file_role(p_name) is not null;
$$;
revoke all on function public.file_role(text), public.file_can_write(text) from public, anon;
grant execute on function public.file_role(text), public.file_can_write(text) to authenticated;

alter policy tenant_docs_owner_only on storage.objects using (bucket_id = 'tenant-docs' and public.file_role(name) = 'owner') with check (bucket_id = 'tenant-docs' and public.file_role(name) = 'owner');
alter policy payment_proofs_owner on storage.objects using (bucket_id = 'payment-proofs' and public.file_role(name) = 'owner') with check (bucket_id = 'payment-proofs' and public.file_role(name) = 'owner');
alter policy kos_logo_owner_write on storage.objects using (bucket_id = 'kos-logo' and public.file_role(name) = 'owner') with check (bucket_id = 'kos-logo' and public.file_role(name) = 'owner');
alter policy facility_photos_staff on storage.objects using (bucket_id = 'facility-photos' and public.file_role(name) is not null) with check (bucket_id = 'facility-photos' and public.file_role(name) is not null);
alter policy kos_logo_staff_read on storage.objects using (bucket_id = 'kos-logo' and public.file_role(name) is not null);
alter policy admin_proofs_read on storage.objects using (bucket_id = 'payment-proofs' and public.file_role(name) in ('owner', 'admin'));
alter policy admin_proofs_add on storage.objects with check (bucket_id = 'payment-proofs' and public.file_role(name) in ('owner', 'admin'));
alter policy admin_docs_add on storage.objects with check (bucket_id = 'tenant-docs' and public.file_role(name) in ('owner', 'admin'));
alter policy plan_active_upload on storage.objects with check (public.file_can_write(name));

-- A tip for who may add a property and hasn't.
do $do$
declare
  v_def text := replace(pg_get_functiondef('public.tip_facts()'::regprocedure), E'\r', '');
  a constant text := '''wording'', exists (';
begin
  if (length(v_def) - length(replace(v_def, a, ''))) / length(a) <> 1 then
    raise exception 'tip_facts(): expected one match';
  end if;
  execute replace(v_def, a, '''one_property'', private.may_add_property() and (select count(*) from private.people p where p.id = auth.uid() and p.active) = 1, ' || a);
end $do$;
