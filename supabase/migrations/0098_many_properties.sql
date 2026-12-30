-- 0098: groundwork for several properties in one account (docs/JURAGAN-SPEC.md,
-- step 1). Nobody sees a difference: private.memberships is empty, and nothing
-- can fill it yet. Additive: the app from before works on.
--
-- public.profiles stays a person's first property, with their role there.
-- private.memberships holds the others.
create table private.memberships (
  person       uuid not null references public.profiles (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  role         public.app_role not null,
  staff_role   text not null default 'caretaker' check (staff_role in ('cleaner', 'caretaker', 'admin')),
  sees_finance boolean not null default false,
  active       boolean not null default true,  -- stopped, never deleted: their work keeps their name
  created_at   timestamptz not null default now(),
  primary key (person, property_id),
  check (not (role = 'staff' and staff_role = 'cleaner' and sees_finance))
);
create index memberships_property_idx on private.memberships (property_id);
alter table private.memberships enable row level security;
revoke all on private.memberships from public, anon, authenticated, service_role;

-- Never the same property twice for one person.
create function private.one_place_each()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.person and p.property_id = new.property_id) then
    raise exception 'Orang ini sudah ada di properti ini.';
  end if;
  return new;
end;
$$;
revoke all on function private.one_place_each() from public, anon, authenticated;
create trigger memberships_one_place before insert or update of person, property_id on private.memberships for each row execute function private.one_place_each();

-- Everyone at every property, with the same columns as profiles.
create view private.people as
  select p.id, p.full_name, p.role, p.property_id, p.active, p.sees_finance, p.staff_role, p.created_at from public.profiles p
  union all
  select m.person, p.full_name, m.role, m.property_id, m.active, m.sees_finance, m.staff_role, m.created_at
    from private.memberships m join public.profiles p on p.id = m.person;
revoke all on private.people from public, anon, authenticated, service_role;

-- Who is asking, at the property the app says it is showing (request header
-- x-kozin-kos). No header: their first property, as always. A property they
-- don't belong to: nobody, never quietly another one.
create function private.me()
returns table (id uuid, full_name text, role public.app_role, property_id uuid, sees_finance boolean, staff_role text)
language sql stable security definer set search_path = '' as $$
  with w as (select nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-kozin-kos', '') as kos)
  select p.id, p.full_name, p.role, p.property_id, p.sees_finance, p.staff_role
    from public.profiles p, w where p.id = (select auth.uid()) and p.active and (w.kos is null or p.property_id::text = w.kos)
  union all
  select m.person, p.full_name, m.role, m.property_id, m.sees_finance, m.staff_role
    from private.memberships m join public.profiles p on p.id = m.person, w
   where m.person = (select auth.uid()) and m.active and m.property_id::text = w.kos;
$$;
revoke all on function private.me() from public, anon, authenticated;

create or replace function public.current_property_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select m.property_id from private.me() m where (select private.second_step_ok());
$$;
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.me() m where m.role = 'owner') and (select private.second_step_ok());
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.me() m where m.role in ('owner', 'staff')) and (select private.second_step_ok());
$$;
create or replace function public.manages()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.me() m where m.role = 'owner' or m.staff_role = 'admin') and (select private.second_step_ok());
$$;
create or replace function public.sees_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.me() m where m.role = 'owner' or (m.role = 'staff' and (m.sees_finance or m.staff_role = 'admin'))) and (select private.second_step_ok());
$$;
create or replace function public.sees_tenants()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.me() m where m.role = 'owner' or m.staff_role <> 'cleaner') and (select private.second_step_ok());
$$;

-- A login outlives one of its properties: before that property goes, the login
-- moves to another one it belongs to. Also a stopped one, because work done
-- there still carries this person's name.
create function private.move_home(p_kos uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r record;
  m private.memberships;
begin
  for r in select p.id from public.profiles p where p.property_id = p_kos loop
    select * into m from private.memberships x where x.person = r.id and x.property_id <> p_kos
     order by x.active desc, x.role = 'owner' desc, x.created_at, x.property_id limit 1;
    continue when not found;
    delete from private.memberships where person = m.person and property_id = m.property_id;
    update public.profiles set property_id = m.property_id, role = m.role, staff_role = m.staff_role, sees_finance = m.sees_finance, active = m.active where id = r.id;
  end loop;
end;
$$;
revoke all on function private.move_home(uuid) from public, anon, authenticated;

create trigger memberships_plan_limit before insert or update on private.memberships for each row execute function private.check_plan_limit();

-- The other places that read who works where. Each piece must be found exactly
-- as often as expected, or nothing changes.
do $do$
declare
  v_def text;
  r record;
  n int;
begin
  for r in select * from (values
    ('private.check_plan_limit()', 'if tg_table_name = ''profiles'' and (', 'if tg_table_name <> ''rooms'' and (', 1),
    ('private.check_plan_limit()', 'from public.profiles where', 'from private.people where', 1),
    ('private.job_person(uuid,text)', 'public.profiles', 'private.people', 1),
    ('private.task_person()', 'public.profiles', 'private.people', 1),
    ('private.recap_digest(uuid,timestamptz)', 'public.profiles', 'private.people', 1),
    ('private.no_cleaners()', 'from public.profiles p where p.id = auth.uid() and p.active and p.role', 'from private.me() p where p.role', 1),
    ('private.log_staff()', 'v_who public.profiles;', 'v_who record;', 1),
    ('private.log_staff()', 'from public.profiles where id = auth.uid() and role = ''staff''', 'from private.me() where role = ''staff''', 1),
    ('private.notice_staff_joined()', E'begin\n', E'begin\n  if current_setting(''kozin.closing'', true) = ''on'' then return null; end if;  -- only moved, not new\n', 1),
    ('public.choose_free_plan()', 'public.profiles', 'private.people', 1),
    ('public.close_facts()', 'public.profiles', 'private.people', 2),
    ('public.create_staff_invite(text,boolean)', 'public.profiles', 'private.people', 1),
    ('public.notice_claim(text)', 'x where x.id = n.person and', 'x where x.id = n.person and x.property_id = n.property_id and', 1),
    ('public.notice_claim(text)', 'x where x.id = v_n.person)', 'x where x.id = v_n.person and x.property_id = v_n.property_id)', 1),
    ('public.notice_claim(text)', 'public.profiles', 'private.people', 3),
    ('public.set_job_people(uuid,uuid,uuid,uuid)', 'where p.id = r.person and p.role <>', 'where p.id = r.person and p.property_id = v_kos and p.role <>', 1),
    ('public.set_job_people(uuid,uuid,uuid,uuid)', 'public.profiles', 'private.people', 2),
    ('public.signup_queue()', 'public.profiles', 'private.people', 2),
    ('public.team_names()', 'public.profiles', 'private.people', 1),
    ('public.tip_facts()', 'public.profiles', 'private.people', 1),
    ('public.close_finish(text,uuid)', 'select coalesce(array_agg(id), ''{}'') into v_users', E'perform private.move_home(p_kos);  -- whoever has another property keeps their login\n  select coalesce(array_agg(id), ''{}'') into v_users', 1)
  ) v (fn, a, b, times) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.b := replace(r.b, E'\r', ''); r.a := replace(r.a, E'\r', '');
    n := (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a);
    if n <> r.times then
      raise exception '%: expected % of %, found %', r.fn, r.times, r.a, n;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;

-- The access rules ask "owner?" and "staff?" once per query instead of once per
-- row. The answer is the same for every row, and me() has a little more to do.
do $do$
declare
  r record;
  v_using text;
  v_check text;
  a constant text := '(?<!SELECT )(public\.)?\m(is_owner|is_staff)\(\)';
  b constant text := '(select public.\2())';
begin
  for r in select p.schemaname, p.tablename, p.policyname, p.qual, p.with_check from pg_catalog.pg_policies p
            where p.schemaname = 'public' and (p.qual ~ a or p.with_check ~ a) loop
    v_using := regexp_replace(r.qual, a, b, 'g');
    v_check := regexp_replace(r.with_check, a, b, 'g');
    execute format('alter policy %I on public.%I', r.policyname, r.tablename)
      || coalesce(' using (' || v_using || ')', '') || coalesce(' with check (' || v_check || ')', '');
  end loop;
end $do$;
