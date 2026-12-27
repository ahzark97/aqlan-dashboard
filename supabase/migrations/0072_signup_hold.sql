-- 0072: sign-up is open, access opens one by one (docs/SIGNUP-HOLD-SPEC.md).
-- A new owner can set up and invite staff, then waits until Kozin's own owner
-- lets them in. Everyone from before is in. Needs 0058, 0063, 0066 and 0071.

alter table public.subscriptions add column let_in_at timestamptz;  -- null: waiting
update public.subscriptions set let_in_at = created_at;

create table private.signup_hold (id boolean primary key default true check (id), hold boolean not null default true);
insert into private.signup_hold default values;
alter table private.signup_hold enable row level security;
revoke all on private.signup_hold from public, anon, authenticated;

-- The owner of Kozin's founding kos, who opens the door for the others.
create function private.is_kozin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_owner() and exists (select 1 from public.properties p where p.founding and p.id = public.current_property_id());
$$;
revoke all on function private.is_kozin() from public, anon, authenticated;

-- Setting up works while waiting; a Pro trial only starts counting later.
create or replace function public.can_write()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.comped or s.plan = 'free' or s.let_in_at is null
           or greatest(s.trial_until, s.paid_until) >= (now() at time zone 'Asia/Jakarta')::date
    from public.subscriptions s where s.property_id = (select public.current_property_id())), false);
$$;
create function public.is_let_in()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.let_in_at is not null from public.subscriptions s where s.property_id = (select public.current_property_id())), false);
$$;
revoke all on function public.is_let_in() from public, anon;
grant execute on function public.is_let_in() to authenticated;
-- No tenant's name or papers come in before the kos is let in.
create policy let_in_first on public.tenants as restrictive for insert to authenticated with check ((select public.is_let_in()));

create or replace function public.my_plan()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('property', s.property_id, 'plan', s.plan, 'comped', s.comped,
                            'trial_until', s.trial_until, 'paid_until', s.paid_until, 'can_write', public.can_write(),
                            'category', (select c.business_category from public.property_settings c where c.property_id = s.property_id),
                            'waiting', s.let_in_at is null, 'kozin', private.is_kozin())
  from public.subscriptions s where s.property_id = public.current_property_id();
$$;

alter table private.notices drop constraint notices_kind_check;
alter table private.notices add constraint notices_kind_check check (kind in ('ending7', 'ending1', 'paid', 'staff', 'contract', 'signup', 'let_in'));

-- Small edits to two functions; stops if one isn't the version expected.
do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.create_kos(text,text,boolean)', 'insert into public.subscriptions (property_id, plan, trial_until)', 'insert into public.subscriptions (property_id, plan, let_in_at, trial_until)'),
    ('public.create_kos(text,text,boolean)', 'then ''pro'' else ''free'' end,', 'then ''pro'' else ''free'' end, case when not (select h.hold from private.signup_hold h) then now() end,'),
    ('public.create_kos(text,text,boolean)', 'case when p_trial then (now()', 'case when p_trial and not (select h.hold from private.signup_hold h) then (now()'),
    ('public.create_kos(text,text,boolean)', 'return v_kos;', 'insert into private.notices (property_id, kind, key) select p.id, ''signup'', v_kos::text from public.properties p where p.founding; return v_kos;'),
    ('public.notice_claim(text)', 'when n.kind in (''paid'', ''contract'') then true', 'when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then true'),
    ('public.notice_claim(text)', '''staff'', (select jsonb_build_object(', '''newcomer'', case when v_n.kind = ''signup'' then (select x.property_name from public.property_settings x where x.property_id::text = v_n.key) end, ''staff'', (select jsonb_build_object(')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;

-- Who is waiting, oldest first; and whether new sign-ups wait. Kozin only.
create function public.signup_queue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_kozin() then
    raise exception 'Tidak diizinkan.';
  end if;
  return jsonb_build_object('hold', (select h.hold from private.signup_hold h), 'waiting', coalesce((
    select jsonb_agg(jsonb_build_object(
             'property', s.property_id, 'name', p.property_name, 'category', p.business_category, 'plan', s.plan, 'since', s.created_at,
             'owner', o.full_name, 'email', u.email,
             'units', (select count(*) from public.rooms r where r.property_id = s.property_id),
             'staff', (select count(*) from public.profiles f where f.property_id = s.property_id and f.role = 'staff' and f.active),
             'ready', p.bank_account_number is not null and exists (select 1 from public.rooms r where r.property_id = s.property_id)) order by s.created_at)
      from public.subscriptions s
      join public.property_settings p on p.property_id = s.property_id
      left join lateral (select x.id, x.full_name from public.profiles x where x.property_id = s.property_id and x.role = 'owner' order by x.created_at limit 1) o on true
      left join auth.users u on u.id = o.id
     where s.let_in_at is null), '[]'::jsonb));
end;
$$;
create function public.let_in(p_property uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_kozin() then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.subscriptions
     set let_in_at = now(),
         trial_until = case when plan = 'pro' and paid_until is null and not comped then (now() at time zone 'Asia/Jakarta')::date + 14 else trial_until end
   where property_id = p_property and let_in_at is null;
  if found then
    insert into private.notices (property_id, kind, key) values (p_property, 'let_in', 'let_in') on conflict do nothing;
  end if;
end;
$$;
-- Only for new sign-ups; who is waiting already stays in the queue.
create function public.set_signup_hold(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_kozin() or p_on is null then
    raise exception 'Tidak diizinkan.';
  end if;
  update private.signup_hold set hold = p_on where id;
end;
$$;
revoke all on function public.signup_queue(), public.let_in(uuid), public.set_signup_hold(boolean) from public, anon;
grant execute on function public.signup_queue(), public.let_in(uuid), public.set_signup_hold(boolean) to authenticated;
