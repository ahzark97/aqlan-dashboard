-- 0063: emails about the plan and staff, and more in the daily email.
-- Needs 0058 and 0061.
--   * plan or trial ends in 7 days / 1 day, a plan payment came in, a staff
--     member joined: to the owner's own login email, once each;
--   * daily email: things to repair and costs due tomorrow;
--   * property_settings.email_off: the emails an owner switched off.
-- Payment receipts and password changes can't be switched off.

alter table public.property_settings add column email_off text[] not null default '{}'
  check (email_off <@ array['daily', 'repairs', 'tomorrow', 'staff', 'ending']);

-- One row per email, so nothing is sent twice. Only the functions below use it.
create table private.notices (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  kind        text not null check (kind in ('ending7', 'ending1', 'paid', 'staff')),
  key         text not null,  -- end date, order number, or person + time
  person      uuid,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  sent_at     timestamptz,
  tries       smallint not null default 0,
  unique (property_id, kind, key)
);
alter table private.notices enable row level security;
revoke all on private.notices from public, anon, authenticated;

create function private.notice_staff_joined()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.notices (property_id, kind, key, person)
  values (new.property_id, 'staff', new.id || ':' || clock_timestamp(), new.id);
  return null;
end;
$$;
revoke all on function private.notice_staff_joined() from public, anon, authenticated;
create trigger profiles_notice_new_staff after insert on public.profiles
  for each row when (new.role = 'staff' and new.active) execute function private.notice_staff_joined();
create trigger profiles_notice_staff_back after update of active on public.profiles
  for each row when (new.role = 'staff' and new.active and not old.active) execute function private.notice_staff_joined();

create function private.check_alert_secret(p_secret text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.app_secrets s where s.name = 'alert'
                 and s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')) then
    raise exception 'Not allowed';
  end if;
end;
$$;
revoke all on function private.check_alert_secret(text) from public, anon, authenticated;

-- Hands over the next email to send, or null. One that fails is offered again
-- after half an hour, for three days at most.
create function public.notice_claim(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Asia/Jakarta';
  v_today date := v_now::date;
  v_n private.notices;
begin
  perform private.check_alert_secret(p_secret);

  -- Reminders are only made in the daytime.
  if extract(hour from v_now) between 8 and 20 then
    insert into private.notices (property_id, kind, key)
    select s.property_id, case when greatest(s.trial_until, s.paid_until) - v_today >= 2 then 'ending7' else 'ending1' end,
           greatest(s.trial_until, s.paid_until)::text
      from public.subscriptions s
     where not s.comped and s.plan <> 'free' and greatest(s.trial_until, s.paid_until) - v_today between 0 and 7
    on conflict do nothing;
  end if;
  insert into private.notices (property_id, kind, key)
  select s.property_id, 'paid', o.order_id
    from public.subscription_orders o join public.subscriptions s on s.id = o.subscription_id
   where o.status = 'settlement' and not o.sandbox and o.covers_until is not null and o.paid_at > now() - interval '3 days'
  on conflict do nothing;

  select n.* into v_n
    from private.notices n
    join public.subscriptions s on s.property_id = n.property_id
    join public.property_settings p on p.property_id = n.property_id
   where n.sent_at is null and n.created_at > now() - interval '3 days'
     and (n.claimed_at is null or n.claimed_at < now() - interval '30 minutes')
     and case
           when n.kind = 'paid' then true
           when n.kind = 'staff' then not 'staff' = any (p.email_off)
             and exists (select 1 from public.profiles x where x.id = n.person and x.active and x.role = 'staff')
           -- Renewed or stopped meanwhile: no reminder any more.
           else not 'ending' = any (p.email_off) and not s.comped and s.plan <> 'free'
             and n.key = greatest(s.trial_until, s.paid_until)::text
             and greatest(s.trial_until, s.paid_until) - v_today between (case n.kind when 'ending7' then 2 else 0 end) and 7
         end
   order by n.created_at, n.id
   limit 1
   for update of n skip locked;
  if not found then
    return null;
  end if;
  update private.notices set claimed_at = now(), tries = tries + 1 where id = v_n.id;

  return (
    select jsonb_build_object(
      'id', v_n.id, 'kind', v_n.kind, 'kos', p.property_name, 'plan', s.plan,
      'emails', coalesce((select jsonb_agg(u.email order by u.email) from public.profiles x join auth.users u on u.id = x.id
                          where x.property_id = v_n.property_id and x.role = 'owner' and x.active and u.email is not null), '[]'::jsonb),
      'until', greatest(s.trial_until, s.paid_until),
      'days', greatest(s.trial_until, s.paid_until) - v_today,
      'trial', s.trial_until is not null and s.trial_until >= coalesce(s.paid_until, s.trial_until),
      'order', (select jsonb_build_object('id', o.order_id, 'plan', o.plan, 'months', o.months, 'amount', o.amount, 'method', o.method_label,
                                          'paid_on', (o.paid_at at time zone 'Asia/Jakarta')::date, 'covers_until', o.covers_until)
                  from public.subscription_orders o where v_n.kind = 'paid' and o.order_id = v_n.key),
      'staff', (select jsonb_build_object('name', x.full_name, 'finance', x.sees_finance) from public.profiles x where x.id = v_n.person))
    from public.subscriptions s join public.property_settings p on p.property_id = s.property_id
    where s.property_id = v_n.property_id);
end;
$$;

create function public.notice_done(p_secret text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  update private.notices set sent_at = now() where id = p_id;
end;
$$;
revoke all on function public.notice_claim(text), public.notice_done(text, uuid) from public;
grant execute on function public.notice_claim(text), public.notice_done(text, uuid) to anon, authenticated;

-- The daily email: + repairs and tomorrow's costs. 'new' marks what broke
-- since the last daily email; only those cause an email by themselves.
create or replace function public.alert_digest(p_property uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  with s as (
    select property_id, property_name, alert_emails, overdue_grace_days, email_off,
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
    'tomorrow', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', e.description, 'amount', e.amount, 'due_date', e.due_date)
             order by e.description)
      from public.expenses e
      where not 'tomorrow' = any (s.email_off)
        and e.property_id = s.property_id and e.paid_on is null and e.due_date = s.today + 1), '[]'::jsonb),
    'repairs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'item', b.name, 'room', b.code, 'condition', b.condition, 'note', b.notes,
               'new', b.broke_at > coalesce((select max(l.claimed_at) from public.alert_log l
                                             where l.property_id = s.property_id and l.day < s.today), now() - interval '1 day'))
             order by b.broke_at desc, b.code)
      from (
        select ty.name, r.code, i.condition,
               -- What was written down when it was last found broken.
               coalesce((select e.notes from public.facility_events e
                          where e.item_id = i.id and e.condition_after <> 'tersedia' and e.notes is not null
                          order by e.created_at desc limit 1), i.notes) as notes,
               coalesce((select min(e.created_at) from public.facility_events e
                          where e.item_id = i.id and e.condition_after <> 'tersedia'
                            and e.created_at > coalesce((select max(g.created_at) from public.facility_events g
                                                          where g.item_id = i.id and g.condition_after = 'tersedia'), '-infinity')),
                        i.created_at) as broke_at
        from public.facility_items i
        join public.facility_types ty on ty.id = i.facility_type_id
        left join public.rooms r on r.id = i.room_id
        where i.property_id = s.property_id and i.condition <> 'tersedia') b
      where not 'repairs' = any (s.email_off)), '[]'::jsonb),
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

-- Switched off = that kos is skipped.
do $do$
declare
  v_def text := replace(pg_get_functiondef('public.daily_alert_claim(text, boolean)'::regprocedure), E'\r', '');
  v_old text := 'where s.alert_hour = extract(hour from v_now)::int';
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'daily_alert_claim changed; update 0063';
  end if;
  execute replace(v_def, v_old, v_old || E'\n    and not ''daily'' = any (s.email_off)');
end $do$;
