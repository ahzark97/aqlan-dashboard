-- 0079: an evening recap (payments, broken things, who comes or goes tomorrow)
-- and a library of ready-made WhatsApp messages. Needs 0058, 0063, 0070.

-- 1. The evening recap ------------------------------------------------------
-- The morning email says what to do today; this one says what happened today
-- and what to get ready for tomorrow. One email, only when there is something.
alter table public.property_settings add column recap_hour smallint not null default 19 check (recap_hour between 0 and 23);
alter table public.property_settings drop constraint property_settings_email_off_check;
alter table public.property_settings add constraint property_settings_email_off_check
  check (email_off <@ array['daily', 'repairs', 'tomorrow', 'staff', 'ending', 'recap', 'reports']);

create table private.recap_log (
  property_id uuid not null references public.properties (id) on delete cascade,
  day         date not null,
  claimed_at  timestamptz not null default now(),
  primary key (property_id, day)
);
revoke all on private.recap_log from public, anon, authenticated;

create function private.recap_digest(p_property uuid, p_since timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (
    select p.property_id, p.property_name, p.alert_emails, (now() at time zone 'Asia/Jakarta')::date as today, p.business_category
    from public.property_settings p where p.property_id = p_property
  )
  select jsonb_build_object(
    'property', s.property_id, 'kos', s.property_name, 'category', s.business_category, 'today', s.today,
    -- The addresses of the daily email (family too), else the owner's login.
    'emails', case when cardinality(s.alert_emails) > 0 then to_jsonb(s.alert_emails) else coalesce((
      select jsonb_agg(u.email order by u.email) from public.profiles x join auth.users u on u.id = x.id
       where x.property_id = s.property_id and x.role = 'owner' and x.active and u.email is not null), '[]'::jsonb) end,
    -- Not old payments being typed in, nor what comes along with a tenant who already lived there.
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('room', i.room_code, 'tenant', i.tenant_name, 'kind', i.kind, 'description', i.description,
               'period_start', i.period_start, 'period_end', i.period_end, 'amount', y.amount, 'method', y.method, 'method_label', y.method_label, 'left', i.remaining)
             order by y.recorded_at)
      from public.payments y
      join public.invoice_overview i on i.id = y.invoice_id
      join public.tenancies t on t.id = i.tenancy_id
      where y.property_id = s.property_id and y.recorded_at > p_since and y.voided_at is null
        and y.paid_on >= s.today - 7 and y.recorded_at <> t.created_at), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object('room', r.code, 'title', k.title, 'kind', k.kind, 'done', k.status = 'done') order by k.created_at)
      from public.tasks k left join public.rooms r on r.id = k.room_id
      where k.property_id = s.property_id and k.source = 'report' and k.created_at > p_since), '[]'::jsonb),
    'broken', coalesce((
      select jsonb_agg(jsonb_build_object('room', r.code, 'item', ty.name, 'condition', b.condition, 'note', e.notes) order by e.created_at)
      from public.facility_items b
      join public.facility_types ty on ty.id = b.facility_type_id
      left join public.rooms r on r.id = b.room_id
      join lateral (select v.created_at, v.notes from public.facility_events v
                     where v.item_id = b.id and v.condition_after <> 'tersedia' and v.created_at > p_since order by v.created_at desc limit 1) e on true
      where b.property_id = s.property_id and b.condition <> 'tersedia'), '[]'::jsonb),
    'arrivals', coalesce((
      select jsonb_agg(jsonb_build_object('room', r.code, 'tenant', n.full_name) order by r.code)
      from public.tenancies t join public.tenants n on n.id = t.tenant_id join public.rooms r on r.id = t.room_id
      where t.property_id = s.property_id and t.status = 'booked' and t.start_date = s.today + 1), '[]'::jsonb),
    'leaving', coalesce((
      select jsonb_agg(jsonb_build_object('room', r.code, 'tenant', n.full_name, 'deposit', t.deposit_amount) order by r.code)
      from public.tenancies t join public.tenants n on n.id = t.tenant_id join public.rooms r on r.id = t.room_id
      where t.property_id = s.property_id and t.status = 'active' and t.end_date = s.today + 1), '[]'::jsonb))
  from s;
$$;
revoke all on function private.recap_digest(uuid, timestamptz) from public, anon, authenticated;

-- One kos at a time whose hour has come, each once a day.
create function public.recap_claim(p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Asia/Jakarta';
  v_kos uuid;
  v_since timestamptz;
begin
  perform private.check_alert_secret(p_secret);
  select s.property_id into v_kos
  from public.property_settings s
  join public.subscriptions b on b.property_id = s.property_id
  join public.properties p on p.id = s.property_id
  where s.recap_hour <= extract(hour from v_now)::int
    and not 'recap' = any (s.email_off)
    and (b.comped or (b.plan in ('pro', 'juragan') and greatest(b.trial_until, b.paid_until) >= v_now::date))
    and not exists (select 1 from private.recap_log l where l.property_id = s.property_id and l.day = v_now::date)
  order by p.created_at, p.id
  limit 1
  for update of p skip locked;
  if v_kos is null then
    return null;
  end if;
  -- Everything since the last recap, at most two days back.
  select greatest(coalesce(max(l.claimed_at), now() - interval '1 day'), now() - interval '2 days') into v_since
    from private.recap_log l where l.property_id = v_kos;
  insert into private.recap_log (property_id, day) values (v_kos, v_now::date);
  return private.recap_digest(v_kos, v_since);
end;
$$;

-- Sending failed: this kos is offered again the next hour.
create function public.recap_failed(p_secret text, p_property uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  delete from private.recap_log where property_id = p_property and day = (now() at time zone 'Asia/Jakarta')::date;
end;
$$;
revoke all on function public.recap_claim(text), public.recap_failed(text, uuid) from public;
grant execute on function public.recap_claim(text), public.recap_failed(text, uuid) to anon, authenticated;

-- 2. Ready-made messages -----------------------------------------------------
-- The built-in ones live in the app (src/lib/wa-library.ts). A row here is what
-- this kos did with one: its own wording, a star, how often it was sent. A key
-- starting with "own-" is a message the owner wrote.
create table public.quick_messages (
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  key         text not null check (key ~ '^[a-z0-9_-]{2,60}$'),
  audience    text not null check (audience in ('calon', 'penghuni')),
  title       text check (char_length(title) between 2 and 60),
  body        text check (char_length(body) between 5 and 2000),
  uses        integer not null default 0 check (uses >= 0),
  pinned      boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (property_id, key),
  check (key not like 'own-%' or (title is not null and body is not null))
);

-- What only goes to someone who lives there. Owner only, so not in
-- property_settings, which staff can read.
create table public.kos_secrets (
  property_id   uuid primary key default public.current_property_id() references public.properties (id) on delete restrict,
  wifi_name     text check (char_length(wifi_name) <= 60),
  wifi_password text check (char_length(wifi_password) <= 80),
  gate_code     text check (char_length(gate_code) <= 60),
  updated_at    timestamptz not null default now()
);

do $do$
declare t text;
begin
  foreach t in array array['quick_messages', 'kos_secrets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_kos_only on public.%I as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()))', t);
    execute format('create policy plan_active_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_write()))', t);
    execute format('create policy plan_active_update on public.%I as restrictive for update to authenticated using (true) with check ((select public.can_write()))', t);
    execute format('create policy plan_active_delete on public.%I as restrictive for delete to authenticated using ((select public.can_write()))', t);
    execute format('create policy owner_only on public.%I for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()))', t);
    execute format('create trigger zz_same_kos before insert or update on public.%I for each row execute function private.same_kos_only()', t);
  end loop;
end $do$;

-- One more time sent, for "most used first".
create function public.count_quick_message(p_key text, p_audience text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.quick_messages as q (key, audience, uses) values (p_key, p_audience, 1)
  on conflict (property_id, key) do update set uses = q.uses + 1;
$$;
revoke all on function public.count_quick_message(text, text) from public, anon;
grant execute on function public.count_quick_message(text, text) to authenticated;
