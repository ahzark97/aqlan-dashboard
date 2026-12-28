-- 0079: an email when a tenant's payment is recorded, and a library of
-- ready-made WhatsApp messages. Needs 0058, 0063, 0072.

-- 1. The email ---------------------------------------------------------------
alter table public.property_settings drop constraint property_settings_email_off_check;
alter table public.property_settings add constraint property_settings_email_off_check
  check (email_off <@ array['daily', 'repairs', 'tomorrow', 'staff', 'ending', 'payments']);
alter table private.notices drop constraint notices_kind_check;
alter table private.notices add constraint notices_kind_check check (kind in ('ending7', 'ending1', 'paid', 'staff', 'contract', 'signup', 'let_in', 'rent'));

-- Not for old payments being typed in: only what was paid in the last week,
-- and not what comes along with a tenant who already lived there.
create function private.notice_tenant_paid()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.paid_on >= (now() at time zone 'Asia/Jakarta')::date - 7
     and not exists (select 1 from public.invoices i join public.tenancies t on t.id = i.tenancy_id where i.id = new.invoice_id and t.created_at = now()) then
    insert into private.notices (property_id, kind, key) values (new.property_id, 'rent', new.id::text) on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function private.notice_tenant_paid() from public, anon, authenticated;
create trigger payments_notice_tenant_paid after insert on public.payments for each row execute function private.notice_tenant_paid();

-- It goes to the addresses of the daily email (family too), else to the owner.
do $do$
declare
  v_def text;
  r record;
begin
  select replace(pg_get_functiondef('public.notice_claim(text)'::regprocedure), E'\r', '') into v_def;
  for r in select * from (values
    ('when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then',
     'when n.kind = ''rent'' then not ''payments'' = any (p.email_off) and (s.comped or s.plan <> ''free'')
             and exists (select 1 from public.payments y where y.id::text = n.key and y.voided_at is null)
           when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then'),
    ('''emails'', coalesce((', '''emails'', case when v_n.kind = ''rent'' and cardinality(p.alert_emails) > 0 then to_jsonb(p.alert_emails) else coalesce(('),
    ('and u.email is not null), ''[]''::jsonb),', 'and u.email is not null), ''[]''::jsonb) end,'),
    ('''contract'', (select jsonb_build_object(', '''payment'', (select jsonb_build_object(''invoice'', i.id, ''tenant'', i.tenant_name, ''room'', i.room_code, ''kind'', i.kind, ''description'', i.description, ''period_start'', i.period_start, ''period_end'', i.period_end,
                                            ''amount'', y.amount, ''paid_on'', y.paid_on, ''method'', y.method, ''method_label'', y.method_label, ''left'', i.remaining)
                    from public.payments y join public.invoice_overview i on i.id = y.invoice_id where v_n.kind = ''rent'' and y.id::text = v_n.key), ''contract'', (select jsonb_build_object(')
  ) v (a, b) loop
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception 'notice_claim: expected one match for %', r.a;
    end if;
    v_def := replace(v_def, r.a, r.b);
  end loop;
  execute v_def;
end $do$;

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
