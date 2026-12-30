-- 0100: one subscription for every property in an account (docs/JURAGAN-SPEC.md,
-- step 3). Additive: the app from before works on.
--
-- One property is the main one: its subscription is what is paid. The others
-- follow it and carry a copy of its plan and dates, kept right by a trigger. So
-- everything that asks for a property's plan (limits, emails, read only) goes on
-- asking exactly as before.
alter table public.subscriptions
  add column follows uuid references public.properties (id) on delete restrict,
  add column main_since date,  -- when another property was made the main one
  add constraint subscriptions_not_itself check (follows <> property_id);
create index subscriptions_follows_idx on public.subscriptions (follows) where follows is not null;

-- Juragan covers them all. Any other plan holds one property: then the others
-- can be seen but not changed. Nothing is ever deleted.
create function private.sync_followers(p_main uuid)
returns void language sql security definer set search_path = '' as $$
  update public.subscriptions f
     set plan = 'juragan',
         comped = m.plan = 'juragan' and m.comped,
         trial_until = case when m.plan = 'juragan' then m.trial_until end,
         paid_until = case when m.plan = 'juragan' then m.paid_until else (now() at time zone 'Asia/Jakarta')::date - 1 end
    from public.subscriptions m where m.property_id = p_main and f.follows = p_main;
$$;
create function private.plan_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_followers(new.property_id);
  return null;
end;
$$;
revoke all on function private.sync_followers(uuid), private.plan_changed() from public, anon, authenticated;
create trigger subscriptions_sync after update of plan, comped, trial_until, paid_until, property_id on public.subscriptions
  for each row when (new.follows is null) execute function private.plan_changed();

-- Properties added since 0099 follow their owner's first one.
update public.subscriptions s set follows = h.property_id
  from private.memberships m join public.profiles h on h.id = m.person
 where m.property_id = s.property_id and m.role = 'owner' and h.role = 'owner'
   and not exists (select 1 from public.profiles x where x.property_id = s.property_id and x.role = 'owner');

-- The main property with Juragan now that this owner may add to: the one on
-- screen, or the one it follows, before any other.
create function private.juragan_main()
returns uuid language sql stable security definer set search_path = '' as $$
  select s.property_id from private.people p join public.subscriptions s on s.property_id = p.property_id
   where p.id = (select auth.uid()) and p.active and p.role = 'owner' and s.follows is null and s.plan = 'juragan'
     and (s.comped or greatest(s.trial_until, s.paid_until) >= (now() at time zone 'Asia/Jakarta')::date)
     and (select private.second_step_ok())
   order by s.property_id = coalesce((select c.follows from public.subscriptions c where c.property_id = (select public.current_property_id())), (select public.current_property_id())) desc, p.created_at
   limit 1;
$$;
revoke all on function private.juragan_main() from public, anon, authenticated;
create or replace function private.may_add_property()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.juragan_main() is not null;
$$;

create or replace function public.add_property(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_main uuid := private.juragan_main();
  v_kos uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_user is null or v_main is null then
    raise exception 'Beberapa properti dalam satu akun ada di paket Juragan.' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 60 then
    raise exception 'Isi nama properti (2 sampai 60 huruf).';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 58));
  perform 1 from public.subscriptions where property_id = v_main for update;
  if exists (select 1 from private.people p join public.property_settings s on s.property_id = p.property_id
              where p.id = v_user and p.active and p.role = 'owner' and lower(s.property_name) = lower(v_name)) then
    raise exception 'Anda sudah punya properti dengan nama ini.';  -- also a double tap
  end if;
  if (select count(*) from private.people p where p.id = v_user and p.active and p.role = 'owner') >= 8
     or (select count(*) from public.subscriptions s where s.follows = v_main) >= 7 then
    raise exception 'Satu akun memuat paling banyak 8 properti.';
  end if;
  insert into public.properties (created_by) values (v_user) returning id into v_kos;
  insert into public.subscriptions (property_id, plan, let_in_at, follows) values (v_kos, 'juragan', now(), v_main);
  perform private.sync_followers(v_main);
  insert into private.memberships (person, property_id, role) values (v_user, v_kos, 'owner');
  perform private.fill_new_kos(v_kos, v_name, v_user);
  return v_kos;
end;
$$;

-- The subscription an owner sees and pays for, whichever of their properties is
-- on screen: the main one's, when they own that too.
create or replace function public.current_subscription_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(m.id, s.id) from public.subscriptions s
    left join public.subscriptions m on m.property_id = s.follows
         and exists (select 1 from private.people p where p.id = (select auth.uid()) and p.active and p.role = 'owner' and p.property_id = s.follows)
   where (select public.is_owner()) and s.property_id = (select public.current_property_id());
$$;

-- Another property becomes the main one, and with it the one that goes on when
-- the plan holds only one. Outside Juragan at most once in 30 days, or one plan
-- would run them all by turns.
create function public.make_main(p_property uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_old uuid;
  v_main public.subscriptions;
  v_one boolean;
  v_rooms int;
begin
  select s.follows into v_old from public.subscriptions s where s.property_id = p_property;
  if v_user is null or v_old is null or not (select private.second_step_ok())
     or (select count(*) from private.people p where p.id = v_user and p.active and p.role = 'owner' and p.property_id in (p_property, v_old)) <> 2 then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  select * into v_main from public.subscriptions where property_id = v_old and follows is null for update;
  if not found then
    raise exception 'Coba lagi.';
  end if;
  v_one := v_main.plan <> 'juragan';
  if v_one and v_main.main_since > v_today - 30 then
    raise exception 'Properti yang aktif bisa diganti lagi mulai %.', to_char(v_main.main_since + 30, 'DD-MM-YYYY');
  end if;
  if v_main.plan = 'free' then
    select count(*) into v_rooms from public.rooms where property_id = p_property;
    if v_rooms > 10 then
      raise exception 'Kos Anda punya % kamar. Paket Free paling banyak 10 kamar.', v_rooms;
    end if;
    if exists (select 1 from private.people where property_id = p_property and role = 'staff' and active) then
      raise exception 'Paket Free tidak memuat akun staf. Hentikan dulu aksesnya di Kos Saya.';
    end if;
  end if;
  delete from public.subscriptions where property_id = p_property;  -- only a copy; payments hang on the main one
  update public.subscriptions set follows = p_property where follows = v_old;
  update public.subscriptions set property_id = p_property, main_since = case when v_one then v_today else main_since end where id = v_main.id;
  insert into public.subscriptions (property_id, plan, let_in_at, follows) values (v_old, 'juragan', v_main.let_in_at, p_property);
  perform private.sync_followers(p_property);
end;
$$;
revoke all on function public.make_main(uuid) from public, anon;
grant execute on function public.make_main(uuid) to authenticated;

-- The main property is deleted: the oldest other one takes over the plan and
-- the days that were paid.
create function private.pass_on_plan(p_kos uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.subscriptions;
  v_next uuid;
begin
  select * into m from public.subscriptions where property_id = p_kos;
  select property_id into v_next from public.subscriptions where follows = p_kos order by created_at, property_id limit 1;
  if v_next is null then return; end if;
  update public.subscriptions set follows = v_next where follows = p_kos and property_id <> v_next;
  update public.subscriptions set follows = null, plan = m.plan, comped = m.comped, trial_until = m.trial_until, paid_until = m.paid_until, monthly_rate = m.monthly_rate, main_since = m.main_since
   where property_id = v_next;
end;
$$;
revoke all on function private.pass_on_plan(uuid) from public, anon, authenticated;

create or replace function public.my_plan()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('property', s.property_id, 'plan', s.plan, 'comped', s.comped,
                            'trial_until', s.trial_until, 'paid_until', s.paid_until, 'can_write', public.can_write(),
                            'category', (select c.business_category from public.property_settings c where c.property_id = s.property_id),
                            'waiting', s.let_in_at is null, 'close_open', (select w.live from private.close_switch w), 'closing_on', (select c.delete_on from private.closing c where c.property_id = s.property_id), 'kozin', private.is_kozin(),
                            -- set when this one follows another property whose plan holds only one
                            'left_out', (select m.plan <> 'juragan' from public.subscriptions m where m.property_id = s.follows))
  from public.subscriptions s where s.property_id = public.current_property_id();
$$;

create or replace function public.my_places()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null or not (select private.second_step_ok()) then null else jsonb_build_object(
    'me', (select jsonb_build_object('property', m.property_id, 'full_name', m.full_name, 'role', m.role, 'staff_role', m.staff_role, 'sees_finance', m.sees_finance) from private.me() m),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', p.property_id, 'name', s.property_name, 'category', s.business_category, 'role', p.role, 'staff_role', p.staff_role,
                                                          'follows', b.follows, 'open', private.kos_can_write(p.property_id))
                                       order by p.property_id <> (select h.property_id from public.profiles h where h.id = p.id), p.created_at, p.property_id)
                        from private.people p join public.property_settings s on s.property_id = p.property_id join public.subscriptions b on b.property_id = p.property_id
                       where p.id = auth.uid() and p.active), '[]'::jsonb),
    'may_add', private.may_add_property() and (select count(*) from private.people p where p.id = auth.uid() and p.active and p.role = 'owner') < 8) end;
$$;

do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    -- one reminder per subscription, not one per property
    ('public.notice_claim(text)', 'where not s.comped and s.plan <> ''free'' and greatest(', 'where s.follows is null and not s.comped and s.plan <> ''free'' and greatest('),
    ('public.choose_free_plan()', 'if not found or v_sub.comped then', 'if not found or v_sub.comped or v_sub.follows is not null then'),
    ('public.subscription_start(text,text,integer,bigint,boolean)', 'if v_sub.comped and not p_sandbox then', E'if v_sub.follows is not null then\n    raise exception ''Not allowed'';  -- pays for nothing: the owner of the main property does\n  end if;\n  if v_sub.comped and not p_sandbox then'),
    ('public.close_facts()', '''paid_until'', case when s.plan', '''paid_until'', case when s.follows is null and not exists (select 1 from public.subscriptions f where f.follows = s.property_id) and s.plan'),
    ('public.close_finish(text,uuid)', 'perform private.move_home(p_kos);', 'perform private.pass_on_plan(p_kos); perform private.move_home(p_kos);')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;
