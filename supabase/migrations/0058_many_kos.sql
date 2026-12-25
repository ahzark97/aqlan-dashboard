-- 0058: many kos in one database (docs/MULTI-OWNER-PLAN.md).
--
-- How one kos is kept apart from another:
--   1. every row carries property_id (the kos it belongs to);
--   2. one extra RESTRICTIVE policy per table: only rows of your own kos.
--      It is added on top of the owner/staff policies, which stay as they are;
--   3. a trigger refuses rows that point at another kos's rows;
--   4. functions that bypass row security are limited by hand (section 5).
-- A login belongs to one kos: profiles.property_id.
-- The existing kos becomes the "founding" kos and keeps all of its rows,
-- files and logins. The site that is live today keeps working after this.

-- 1. The kos -----------------------------------------------------------------
create table public.properties (
  id         uuid primary key default gen_random_uuid(),
  founding   boolean not null default false,  -- Kozin's own kos; its older files have no kos folder
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index properties_one_founding on public.properties (founding) where founding;
alter table public.properties enable row level security;
revoke all on public.properties from anon, authenticated;
insert into public.properties (founding) values (true);

-- active = false: this person no longer works here. Kept, because payments
-- and documents name who recorded them.
alter table public.profiles add column property_id uuid references public.properties (id) on delete restrict,
  add column active boolean not null default true;
update public.profiles set property_id = (select id from public.properties where founding);
alter table public.profiles alter column property_id set not null;
create index profiles_property_idx on public.profiles (property_id);

create or replace function public.current_property_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.property_id from public.profiles p where p.id = (select auth.uid()) and p.active;
$$;
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'owner');
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role in ('owner', 'staff'));
$$;
revoke all on function public.current_property_id() from public, anon;
grant execute on function public.current_property_id() to authenticated;

-- 2. Plans -------------------------------------------------------------------
alter table public.subscriptions
  add column property_id uuid references public.properties (id) on delete restrict,
  add column trial_until date;  -- last day of the free trial
update public.subscriptions set property_id = (select id from public.properties where founding);
alter table public.subscriptions alter column property_id set not null;
alter table public.subscriptions add constraint subscriptions_property_key unique (property_id);
-- Three plans since 2026-12-25: Basic became part of Pro. Old test orders may
-- still say 'basic', so only the plan a kos can be on is narrowed.
update public.subscriptions set plan = 'pro' where plan = 'basic';
alter table public.subscriptions drop constraint subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check check (plan in ('free', 'pro', 'juragan'));

create or replace function public.current_subscription_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select s.id from public.subscriptions s
  where (select public.is_owner()) and s.property_id = (select public.current_property_id());
$$;

-- False once a trial or a paid period is over: everything stays visible,
-- nothing can be added or changed.
create or replace function public.can_write()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.comped or s.plan = 'free'
           or greatest(s.trial_until, s.paid_until) >= (now() at time zone 'Asia/Jakarta')::date
    from public.subscriptions s where s.property_id = (select public.current_property_id())), false);
$$;
revoke all on function public.can_write() from public, anon;
grant execute on function public.can_write() to authenticated;

-- 3. property_id on every table, and the lock --------------------------------
do $do$
declare
  v_founding uuid := (select id from public.properties where founding);
  t text;
begin
  foreach t in array array[
    'alert_log', 'building_meters', 'doc_purge_log', 'document_requirements', 'expense_categories', 'expenses',
    'facility_events', 'facility_items', 'facility_types', 'guest_stays', 'invoices', 'message_templates',
    'monthly_fee_rooms', 'monthly_fees', 'payments', 'payout_accounts', 'prepay_rules', 'property_settings',
    'recurring_bills', 'rent_discounts', 'room_rates', 'rooms', 'service_jobs', 'services', 'tenancies',
    'tenant_documents', 'tenants']
  loop
    -- A constant default fills existing rows without firing their triggers.
    execute format('alter table public.%I add column property_id uuid not null default %L references public.properties (id) on delete restrict', t, v_founding);
    execute format('alter table public.%I alter column property_id set default public.current_property_id()', t);
    execute format('create index %I on public.%I (property_id)', t || '_property_idx', t);
    execute format('create policy own_kos_only on public.%I as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()))', t);
    execute format('create policy plan_active_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_write()))', t);
    execute format('create policy plan_active_update on public.%I as restrictive for update to authenticated using (true) with check ((select public.can_write()))', t);
    -- Deleting ID photos stays possible after a plan ends (privacy).
    if t <> 'tenant_documents' then
      execute format('create policy plan_active_delete on public.%I as restrictive for delete to authenticated using ((select public.can_write()))', t);
    end if;
  end loop;
end $do$;
drop policy plan_active_insert on public.doc_purge_log;  -- the purge writes its log

create policy own_kos_only on public.profiles as restrictive for all to authenticated
  using (id = (select auth.uid()) or property_id = (select public.current_property_id()));

-- The waitlist belongs to Kozin, not to every kos owner.
drop policy waitlist_survey_owner_read on public.waitlist_survey;
create policy waitlist_survey_kozin_read on public.waitlist_survey for select to authenticated
  using ((select public.is_owner()) and exists (select 1 from public.properties p where p.founding and p.id = (select public.current_property_id())));
grant select on public.properties to authenticated;
create policy properties_own on public.properties for select to authenticated using (id = (select public.current_property_id()));

-- Names that were unique in the whole database are now unique per kos.
alter table public.alert_log drop constraint alert_log_pkey, add primary key (property_id, day);
alter table public.document_requirements drop constraint document_requirements_pkey, add primary key (property_id, occupant_type, doc_key);
alter table public.message_templates drop constraint message_templates_pkey, add primary key (property_id, key);
alter table public.prepay_rules drop constraint prepay_rules_pkey, add primary key (property_id, months);
alter table public.property_settings drop constraint property_settings_pkey, add primary key (property_id);
alter table public.rooms drop constraint rooms_code_key, add constraint rooms_code_key unique (property_id, code);
alter table public.recurring_bills drop constraint recurring_bills_name_key, add constraint recurring_bills_name_key unique (property_id, name);
alter table public.facility_types drop constraint facility_types_name_key, add constraint facility_types_name_key unique (property_id, name);
alter table public.expense_categories drop constraint expense_categories_builtin_key, add constraint expense_categories_builtin_key unique (property_id, builtin);
drop index public.expense_categories_name_key;
create unique index expense_categories_name_key on public.expense_categories (property_id, lower(btrim(name)));

-- No Aqlan values for a new kos.
alter table public.property_settings alter column property_name drop default, alter column room_size set default '', alter column agent_name set default '';

-- 4. A row can't point at another kos's row -----------------------------------
create or replace function private.same_kos_only()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(new);
  v_id uuid;
  v_kos uuid;
begin
  if tg_op = 'UPDATE' and new.property_id is distinct from old.property_id then
    raise exception 'Kos tidak bisa diganti.' using errcode = '42501';
  end if;
  for i in 0 .. tg_nargs / 2 - 1 loop
    v_id := (v_row ->> tg_argv[2 * i])::uuid;
    continue when v_id is null;
    execute format('select property_id from public.%I where id = $1', tg_argv[2 * i + 1]) into v_kos using v_id;
    if v_kos is distinct from new.property_id then
      raise exception 'Data tidak ditemukan di kos ini.' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.same_kos_only() from public, anon, authenticated;

do $do$
declare r record;
begin
  -- Every foreign key between two tables that carry property_id.
  for r in
    select c.relname as child, string_agg(format('%L, %L', a.attname, p.relname), ', ') as args
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid
    join pg_class p on p.oid = k.confrelid
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.connamespace = 'public'::regnamespace and cardinality(k.conkey) = 1
      and p.relname not in ('properties', 'profiles')
      and exists (select 1 from pg_attribute x where x.attrelid = c.oid and x.attname = 'property_id' and not x.attisdropped)
      and exists (select 1 from pg_attribute x where x.attrelid = p.oid and x.attname = 'property_id' and not x.attisdropped)
    group by c.relname
  loop
    execute format('create trigger zz_same_kos before insert or update on public.%I for each row execute function private.same_kos_only(%s)', r.child, r.args);
  end loop;
end $do$;

-- 5. Functions ---------------------------------------------------------------
-- Small edits to existing functions. Each must match exactly the expected
-- number of times, otherwise the whole migration stops.
create or replace function private.patch_function(p_name text, p_old text, p_new text, p_times int default 1)
returns void language plpgsql set search_path = '' as $$
declare
  v_def text;
  v_n int;
begin
  select replace(pg_get_functiondef(p.oid), E'\r', '') into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_name;
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> p_times then
    raise exception 'patch %: expected % match(es), found %', p_name, p_times, v_n;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

-- Triggers: the kos of the row being saved.
select private.patch_function(f, 'from public.property_settings limit 1', 'from public.property_settings where property_id = new.property_id')
from unnest(array['agent_commission_on_check_in', 'enforce_move_in_rules', 'couples_allowed_check']) f;
select private.patch_function('enforce_move_in_rules', 'on q.occupant_type = new.occupant_type', 'on q.property_id = new.property_id and q.occupant_type = new.occupant_type');
select private.patch_function('expense_category_sync', 'where builtin = new.category', 'where property_id = new.property_id and builtin = new.category');
select private.patch_function('expense_category_sync', 'from public.expense_categories where id = new.category_id', 'from public.expense_categories where property_id = new.property_id and id = new.category_id');
select private.patch_function('add_fees_to_rent', 'where f.active', 'where f.property_id = new.property_id and f.active');
select private.patch_function('payout_accounts_limit', 'from public.payout_accounts)', 'from public.payout_accounts where property_id = new.property_id)');
-- Functions called by the app: the caller's kos.
select private.patch_function(f, 'from public.property_settings limit 1', 'from public.property_settings where property_id = public.current_property_id()')
from unnest(array['late_fee_amount', 'record_guest_stay']) f;
select private.patch_function(f, 'from public.tenancies where id = p_tenancy_id', 'from public.tenancies where property_id = public.current_property_id() and id = p_tenancy_id')
from unnest(array['record_guest_stay', 'record_service_job']) f;
select private.patch_function('record_service_job', 'from public.services where id = p_service_id', 'from public.services where property_id = public.current_property_id() and id = p_service_id');
select private.patch_function(f, E'    raise exception ''Not allowed'';\n  end if;', E'    raise exception ''Not allowed'';\n  end if;\n  if not public.can_write() then\n    raise exception ''Masa paket sudah habis. Perpanjang di menu Langganan.'';\n  end if;')
from unnest(array['record_guest_stay', 'record_service_job']) f;
-- These run whenever a page opens, so they skip quietly instead.
select private.patch_function(f, E'    raise exception ''Not allowed'';\n  end if;', E'    raise exception ''Not allowed'';\n  end if;\n  if not public.can_write() then\n    return 0;\n  end if;')
from unnest(array['generate_due_invoices', 'generate_monthly_bills']) f;
-- A paid plan ends the trial.
select private.patch_function('subscription_settle', 'monthly_rate = v_rate', 'monthly_rate = v_rate, trial_until = null');
drop function private.patch_function(text, text, text, int);

-- Bills with their own kos's settings, also when read without row security.
do $do$
declare v_def text := pg_get_viewdef('public.invoice_overview'::regclass);
begin
  if v_def !~ 'CROSS JOIN property_settings s' or v_def !~ 'i\.fees_label\s+FROM' then
    raise exception 'invoice_overview changed; update 0058';
  end if;
  v_def := replace(v_def, 'CROSS JOIN property_settings s', 'JOIN property_settings s ON s.property_id = i.property_id');
  v_def := regexp_replace(v_def, 'i\.fees_label\s+FROM', 'i.fees_label, i.property_id FROM');
  execute 'create or replace view public.invoice_overview with (security_invoker = true) as ' || v_def;
end $do$;

-- The daily email, one kos at a time. alert_digest() without a kos = the
-- caller's own (used by the preview in Pengaturan).
drop function public.alert_digest();
create function public.alert_digest(p_property uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  with s as (
    select property_id, property_name, alert_emails, overdue_grace_days,
           (now() at time zone 'Asia/Jakarta')::date as today
    from public.property_settings where property_id = coalesce(p_property, public.current_property_id())
  )
  select jsonb_build_object(
    'property', s.property_id,
    'kos', s.property_name,
    'emails', to_jsonb(coalesce(s.alert_emails, '{}')),
    'grace', s.overdue_grace_days,
    'today', s.today,
    'rent', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'room', i.room_code, 'tenant', i.tenant_name, 'kind', i.kind,
               'period_start', i.period_start, 'period_end', i.period_end,
               'description', i.description, 'remaining', i.remaining,
               'due_date', i.due_date, 'days_late', i.days_late)
             order by i.days_late desc, i.room_code)
      from public.invoice_overview i
      where i.property_id = s.property_id and i.needs_alert), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', e.description, 'amount', e.amount, 'due_date', e.due_date)
             order by e.due_date)
      from public.expenses e
      where e.property_id = s.property_id and e.paid_on is null and e.due_date < s.today), '[]'::jsonb),
    'docs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant', p.tenant_name, 'room', p.room_code, 'files', p.files, 'purge_on', p.purge_on)
             order by p.purge_on)
      from public.doc_purge_schedule() p
      join public.tenants tn on tn.id = p.tenant_id and tn.property_id = s.property_id
      where p.purge_on <= s.today + 7), '[]'::jsonb)
  )
  from s;
$$;
revoke all on function public.alert_digest(uuid) from public, anon;
grant execute on function public.alert_digest(uuid) to authenticated;

-- Claims the next kos whose hour it is; call again until not_now.
create or replace function public.daily_alert_claim(p_secret text, p_dry boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Asia/Jakarta';
  v_kos uuid;
begin
  if not exists (select 1 from private.app_secrets s where s.name = 'alert'
                 and s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')) then
    raise exception 'Not allowed';
  end if;
  if p_dry then
    return public.alert_digest((select id from public.properties where founding)) || jsonb_build_object('claimed', false);
  end if;
  -- The email is part of Pro (its trial too) and Juragan.
  select s.property_id into v_kos
  from public.property_settings s
  join public.subscriptions b on b.property_id = s.property_id
  join public.properties p on p.id = s.property_id
  where s.alert_hour = extract(hour from v_now)::int
    and (b.comped or (b.plan in ('pro', 'juragan') and greatest(b.trial_until, b.paid_until) >= v_now::date))
    and not exists (select 1 from public.alert_log l where l.property_id = s.property_id and l.day = v_now::date)
  order by p.created_at, p.id
  limit 1
  for update of p skip locked;
  if v_kos is null then
    return jsonb_build_object('claimed', false, 'not_now', true);
  end if;
  insert into public.alert_log (property_id, day) values (v_kos, v_now::date) on conflict do nothing;
  if not found then
    return jsonb_build_object('claimed', false, 'not_now', true);
  end if;
  return public.alert_digest(v_kos) || jsonb_build_object('claimed', true);
end;
$$;

drop function public.daily_alert_done(text, integer, integer, text);
create function public.daily_alert_done(p_secret text, p_recipients integer, p_items integer, p_error text default null, p_property uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_kos uuid := coalesce(p_property, (select id from public.properties where founding));
begin
  if not exists (select 1 from private.app_secrets s where s.name = 'alert'
                 and s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')) then
    raise exception 'Not allowed';
  end if;
  if p_error is not null then
    delete from public.alert_log where property_id = v_kos and day = v_today and sent_at is null;
  else
    update public.alert_log set sent_at = now(), recipients = p_recipients, items = p_items, error = null
     where property_id = v_kos and day = v_today;
  end if;
end;
$$;
revoke all on function public.daily_alert_done(text, integer, integer, text, uuid) from public;
grant execute on function public.daily_alert_done(text, integer, integer, text, uuid) to anon, authenticated;

-- 6. Files: <kos id>/... Older files of the founding kos have no kos folder. --
create or replace function public.is_own_file(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when exists (select 1 from public.properties p where p.id::text = split_part(p_name, '/', 1))
                then split_part(p_name, '/', 1) = me.id::text
                else me.founding end
    from public.properties me where me.id = public.current_property_id()), false);
$$;
revoke all on function public.is_own_file(text) from public, anon;
grant execute on function public.is_own_file(text) to authenticated;
create policy own_kos_files on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('tenant-docs', 'payment-proofs', 'facility-photos', 'kos-logo') or public.is_own_file(name))
  with check (bucket_id not in ('tenant-docs', 'payment-proofs', 'facility-photos', 'kos-logo') or public.is_own_file(name));
create policy plan_active_upload on storage.objects as restrictive for insert to authenticated
  with check ((select public.can_write()));

-- 7. Limits per plan ---------------------------------------------------------
create or replace function private.plan_limit(p_property uuid, p_what text)
returns int language sql stable security definer set search_path = '' as $$
  select case when s.comped then null
              when s.plan = 'free' then case p_what when 'rooms' then 10 else 0 end end
  from public.subscriptions s where s.property_id = p_property;
$$;
revoke all on function private.plan_limit(uuid, text) from public, anon, authenticated;

create or replace function private.check_plan_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_max int;
  v_n int;
begin
  if tg_table_name = 'profiles' and (to_jsonb(new) ->> 'role' <> 'staff' or not (to_jsonb(new) ->> 'active')::boolean
     or (tg_op = 'UPDATE' and (to_jsonb(old) ->> 'active')::boolean and to_jsonb(old) ->> 'role' = 'staff')) then
    return new;
  end if;
  perform 1 from public.subscriptions where property_id = new.property_id for update;  -- one at a time
  v_max := private.plan_limit(new.property_id, case tg_table_name when 'rooms' then 'rooms' else 'staff' end);
  if v_max is null then
    return new;
  end if;
  if tg_table_name = 'rooms' then
    select count(*) into v_n from public.rooms where property_id = new.property_id;
    if v_n >= v_max then
      raise exception 'Paket Anda memuat paling banyak % kamar. Naikkan paket di menu Langganan.', v_max;
    end if;
  else
    select count(*) into v_n from public.profiles where property_id = new.property_id and role = 'staff' and active;
    if v_n >= v_max then
      raise exception 'Paket Anda memuat paling banyak % staf. Naikkan paket di menu Langganan.', v_max;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.check_plan_limit() from public, anon, authenticated;
create trigger rooms_plan_limit before insert on public.rooms for each row execute function private.check_plan_limit();
create trigger profiles_plan_limit before insert or update on public.profiles for each row execute function private.check_plan_limit();

-- 8. A new owner -------------------------------------------------------------
-- Creates the signed-in person's kos with neutral starting data. Once per login.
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
  insert into public.subscriptions (property_id, plan, trial_until)
  values (v_kos, case when p_trial then 'pro' else 'free' end,
          case when p_trial then (now() at time zone 'Asia/Jakarta')::date + 14 end);
  insert into public.profiles (id, full_name, role, property_id) values (v_user, v_full, 'owner', v_kos);
  insert into public.property_settings (property_id, property_name, alert_emails)
  values (v_kos, v_name, coalesce((select array[u.email::text] from auth.users u where u.id = v_user and u.email is not null), '{}'));

  insert into public.document_requirements (property_id, occupant_type, doc_key, level)
  select v_kos, o::public.occupant_type, k, l from (values
    ('single', 'ktp_tenant', 'required'), ('single', 'other', 'off'),
    ('married_couple', 'ktp_tenant', 'required'), ('married_couple', 'ktp_husband', 'required'),
    ('married_couple', 'marriage_proof', 'required'), ('married_couple', 'other', 'off')) v(o, k, l);
  insert into public.expense_categories (property_id, name, builtin, sort_order)
  select v_kos, n, b::public.expense_category, s from (values
    ('Listrik gedung', 'listrik_gedung', 10), ('Air PAM', 'air_pam', 20), ('Internet', 'internet', 30),
    ('Gaji penjaga', 'gaji_penjaga', 40), ('Layanan online', 'layanan_online', 50), ('Komisi agen', 'komisi', 60),
    ('Perawatan gedung', 'perawatan', 70), ('Lainnya', 'lainnya', 900)) v(n, b, s);
  insert into public.facility_types (property_id, name, name_en, per_room, sort_order)
  select v_kos, n, e, r, s from (values
    ('Tempat tidur', 'Bed frame', true, 10), ('Kasur', 'Mattress', true, 20), ('Lemari', 'Wardrobe', true, 30),
    ('Meja', 'Desk', true, 40), ('Kursi', 'Chair', true, 50), ('AC', 'Air conditioner', true, 60),
    ('Kulkas bersama', 'Shared fridge', false, 90), ('Router WiFi', 'WiFi router', false, 91), ('CCTV', 'CCTV', false, 92)) v(n, e, r, s);
  return v_kos;
end;
$$;
revoke all on function public.create_kos(text, text, boolean) from public, anon;
grant execute on function public.create_kos(text, text, boolean) to authenticated;

-- After a trial or paid period: go on with Free, if the kos fits.
create or replace function public.choose_free_plan()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sub public.subscriptions;
  v_rooms int;
begin
  select * into v_sub from public.subscriptions where id = public.current_subscription_id() for update;
  if not found or v_sub.comped then
    raise exception 'Not allowed';
  end if;
  if v_sub.paid_until >= (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Paket Anda masih aktif sampai %.', to_char(v_sub.paid_until, 'DD-MM-YYYY');
  end if;
  select count(*) into v_rooms from public.rooms where property_id = v_sub.property_id;
  if v_rooms > 10 then
    raise exception 'Kos Anda punya % kamar. Paket Free paling banyak 10 kamar.', v_rooms;
  end if;
  if exists (select 1 from public.profiles where property_id = v_sub.property_id and role = 'staff' and active) then
    raise exception 'Paket Free tidak memuat akun staf. Hentikan dulu aksesnya di Kos Saya.';
  end if;
  update public.subscriptions set plan = 'free', trial_until = null, paid_until = null, monthly_rate = null where id = v_sub.id;
end;
$$;
revoke all on function public.choose_free_plan() from public, anon;
grant execute on function public.choose_free_plan() to authenticated;

-- What the app shows about the caller's plan (staff may know it too).
create or replace function public.my_plan()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('property', s.property_id, 'plan', s.plan, 'comped', s.comped,
                            'trial_until', s.trial_until, 'paid_until', s.paid_until, 'can_write', public.can_write())
  from public.subscriptions s where s.property_id = public.current_property_id();
$$;
revoke all on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- 9. Staff invites -----------------------------------------------------------
-- The owner sends a link. Only its hash is stored; it works once, for 7 days.
create table public.staff_invites (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  token_hash  text not null unique,
  expires_at  timestamptz not null default now() + interval '7 days',
  created_at  timestamptz not null default now()
);
create index staff_invites_property_idx on public.staff_invites (property_id);
alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;
grant select (id, property_id, name, expires_at, created_at), delete on public.staff_invites to authenticated;
create policy staff_invites_owner on public.staff_invites for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy own_kos_only on public.staff_invites as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));

create or replace function private.invite_hash(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;
revoke all on function private.invite_hash(text) from public, anon, authenticated;

create or replace function public.create_staff_invite(p_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  v_max int;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 60 then
    raise exception 'Isi nama staf (2 sampai 60 huruf).';
  end if;
  perform 1 from public.subscriptions where property_id = v_kos for update;
  delete from public.staff_invites where property_id = v_kos and expires_at < now();
  v_max := private.plan_limit(v_kos, 'staff');
  if (select count(*) from public.profiles where property_id = v_kos and role = 'staff' and active)
     + (select count(*) from public.staff_invites where property_id = v_kos) >= v_max then
    raise exception 'Paket Anda memuat paling banyak % staf. Naikkan paket di menu Langganan.', v_max;
  end if;
  insert into public.staff_invites (property_id, name, token_hash) values (v_kos, btrim(p_name), private.invite_hash(v_token));
  return v_token;
end;
$$;

-- Whoever holds the link may see which kos invited them.
create or replace function public.staff_invite_info(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', s.property_name, 'name', i.name)
  from public.staff_invites i join public.property_settings s on s.property_id = i.property_id
  where i.token_hash = private.invite_hash(p_token) and i.expires_at > now();
$$;

create or replace function public.accept_staff_invite(p_token text, p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_full text := btrim(coalesce(p_full_name, ''));
  v_inv public.staff_invites;
  v_me public.profiles;
begin
  if v_user is null then
    raise exception 'Tidak diizinkan.';
  end if;
  if char_length(v_full) not between 2 and 60 then
    raise exception 'Isi nama Anda (2 sampai 60 huruf).';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 58));
  delete from public.staff_invites where token_hash = private.invite_hash(p_token) and expires_at > now() returning * into v_inv;
  if not found then
    raise exception 'Undangan ini sudah dipakai atau kedaluwarsa. Minta tautan baru ke pemilik kos.';
  end if;
  select * into v_me from public.profiles where id = v_user;
  if not found then
    insert into public.profiles (id, full_name, role, property_id) values (v_user, v_full, 'staff', v_inv.property_id);
  elsif not v_me.active and v_me.role = 'staff' and v_me.property_id = v_inv.property_id then
    update public.profiles set active = true, full_name = v_full where id = v_user;
  else
    raise exception 'Akun ini sudah terhubung ke sebuah kos. Pakai email lain.';
  end if;
end;
$$;

create or replace function public.remove_staff(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.profiles set active = false
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;
revoke all on function public.create_staff_invite(text), public.accept_staff_invite(text, text), public.remove_staff(uuid), public.staff_invite_info(text) from public, anon;
grant execute on function public.create_staff_invite(text), public.accept_staff_invite(text, text), public.remove_staff(uuid) to authenticated;
grant execute on function public.staff_invite_info(text) to anon, authenticated;
