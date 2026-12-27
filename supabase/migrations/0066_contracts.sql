-- 0066: the digital contract (docs/CONTRACT-SPEC.md). Needs 0058, 0061, 0063.

alter table public.property_settings
  add column contract_body text check (char_length(contract_body) between 50 and 20000),  -- null = the built-in text
  add column house_rules   text check (char_length(house_rules) <= 10000);                -- null = built-in, '' = none
alter table public.message_templates drop constraint if exists message_templates_key_check;
alter table public.message_templates add constraint message_templates_key_check
  check (key in ('pengingat', 'tamu', 'layanan', 'peringatan', 'kwitansi', 'teknisi', 'vendor', 'kontrak'));

create table public.contracts (
  id               uuid primary key default gen_random_uuid(),
  property_id      uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  tenancy_id       uuid not null references public.tenancies (id) on delete cascade,
  tenant_id        uuid not null references public.tenants (id) on delete cascade,
  kos_name         text not null,
  room_code        text not null,
  tenant_name      text not null,
  body             text not null check (char_length(body) between 50 and 30000),
  rules            text not null default '' check (char_length(rules) <= 12000),
  fingerprint      text not null,  -- SHA-256 of the text both sides saw
  owner_name       text not null,
  owner_signature  text not null check (owner_signature ~ '^iVBOR[A-Za-z0-9+/]+=*$' and char_length(owner_signature) <= 900000),
  token_hash       text not null unique,
  expires_at       timestamptz not null,
  created_at       timestamptz not null default now(),
  signed_name      text check (char_length(signed_name) between 2 and 100),
  tenant_signature text check (tenant_signature ~ '^iVBOR[A-Za-z0-9+/]+=*$' and char_length(tenant_signature) <= 400000),
  signed_at        timestamptz,
  check ((signed_at is null) = (signed_name is null) and (signed_at is null) = (tenant_signature is null))
);
create index contracts_tenancy_idx on public.contracts (tenancy_id);
create index contracts_tenant_idx on public.contracts (tenant_id);
create index contracts_property_idx on public.contracts (property_id);

-- Owners read, and may take back one that isn't signed. Writing happens only
-- in the functions below, so a signed contract stays as it was.
alter table public.contracts enable row level security;
revoke all on public.contracts from anon, authenticated;
grant select (id, property_id, tenancy_id, tenant_id, kos_name, room_code, tenant_name, body, rules, fingerprint, owner_name, owner_signature,
              expires_at, created_at, signed_name, tenant_signature, signed_at) on public.contracts to authenticated;
grant delete on public.contracts to authenticated;
create policy own_kos_only on public.contracts as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));
create policy contracts_owner_read on public.contracts for select to authenticated using ((select public.is_owner()));
create policy contracts_owner_cancel on public.contracts for delete to authenticated using ((select public.is_owner()) and signed_at is null);
create trigger zz_same_kos before insert or update on public.contracts for each row
  execute function private.same_kos_only('tenancy_id', 'tenancies', 'tenant_id', 'tenants');

-- Pro (its trial too) and Juragan.
create function private.kos_has_pro(p_kos uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.subscriptions s where s.property_id = p_kos
                 and (s.comped or (s.plan in ('pro', 'juragan') and greatest(s.trial_until, s.paid_until) >= (now() at time zone 'Asia/Jakarta')::date)));
$$;
revoke all on function private.kos_has_pro(uuid) from public, anon, authenticated;

-- Freezes the text and gives back the code for the link, once. An earlier one
-- that wasn't signed is replaced, so its link stops working.
create function public.send_contract(p_tenancy_id uuid, p_body text, p_rules text, p_signature text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_kos   uuid := public.current_property_id();
  v_t     record;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not private.kos_has_pro(v_kos) then
    raise exception 'Kontrak digital ada di paket Pro. Naikkan paket di menu Langganan.';
  end if;
  select t.id, t.tenant_id, r.code, n.full_name into v_t
    from public.tenancies t join public.rooms r on r.id = t.room_id join public.tenants n on n.id = t.tenant_id
   where t.id = p_tenancy_id and t.property_id = v_kos and t.status in ('booked', 'active')
   for update of t;
  if not found then
    raise exception 'Penghuni tidak ditemukan.';
  end if;
  delete from public.contracts where tenancy_id = p_tenancy_id and signed_at is null;
  insert into public.contracts (property_id, tenancy_id, tenant_id, kos_name, room_code, tenant_name, body, rules, fingerprint,
                                owner_name, owner_signature, token_hash, expires_at)
  select v_kos, v_t.id, v_t.tenant_id, s.property_name, v_t.code, v_t.full_name, p_body, coalesce(p_rules, ''),
         encode(sha256(convert_to(p_body || E'\n\n' || coalesce(p_rules, ''), 'UTF8')), 'hex'),
         (select p.full_name from public.profiles p where p.id = auth.uid()), p_signature, private.invite_hash(v_token), now() + interval '14 days'
    from public.property_settings s where s.property_id = v_kos;
  return v_token;
end;
$$;

-- Whoever holds the link may read that one contract.
create function public.contract_open(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', c.kos_name, 'room', c.room_code, 'tenant', c.tenant_name, 'body', c.body, 'rules', c.rules,
                            'fingerprint', c.fingerprint, 'owner', c.owner_name, 'owner_signature', c.owner_signature, 'sent_at', c.created_at,
                            'expires_at', c.expires_at, 'signed_name', c.signed_name, 'tenant_signature', c.tenant_signature, 'signed_at', c.signed_at)
    from public.contracts c join public.tenancies t on t.id = c.tenancy_id
   where c.token_hash = private.invite_hash(p_token) and c.expires_at > now()
     and (c.signed_at is not null or t.status in ('booked', 'active'));
$$;

create function public.contract_sign(p_token text, p_name text, p_signature text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_c public.contracts;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 100 then
    raise exception 'Isi nama lengkap Anda.';
  end if;
  if p_signature is null or p_signature !~ '^iVBOR[A-Za-z0-9+/]+=*$' or char_length(p_signature) > 400000 then
    raise exception 'Tanda tangan belum terbaca. Coba lagi.';
  end if;
  select c.* into v_c from public.contracts c join public.tenancies t on t.id = c.tenancy_id
   where c.token_hash = private.invite_hash(p_token) and c.expires_at > now() and t.status in ('booked', 'active')
   for update of c;
  if not found then
    raise exception 'Tautan ini sudah tidak berlaku. Minta tautan baru ke pemilik kos.';
  end if;
  if v_c.signed_at is not null then
    raise exception 'Kontrak ini sudah ditandatangani.';
  end if;
  -- The same link keeps working for a while, so the tenant can save the PDF.
  update public.contracts set signed_name = btrim(p_name), tenant_signature = p_signature, signed_at = now(), expires_at = now() + interval '30 days'
   where id = v_c.id;
  insert into private.notices (property_id, kind, key) values (v_c.property_id, 'contract', v_c.id::text) on conflict do nothing;
end;
$$;
revoke all on function public.send_contract(uuid, text, text, text), public.contract_open(text), public.contract_sign(text, text, text) from public, anon;
grant execute on function public.send_contract(uuid, text, text, text) to authenticated;
grant execute on function public.contract_open(text), public.contract_sign(text, text, text) to anon, authenticated;

-- An email to the owner when a contract is signed (0063's list of emails).
alter table private.notices drop constraint notices_kind_check;
alter table private.notices add constraint notices_kind_check check (kind in ('ending7', 'ending1', 'paid', 'staff', 'contract'));
do $do$
declare
  v_def text;
  r record;
begin
  select replace(pg_get_functiondef('public.notice_claim(text)'::regprocedure), E'\r', '') into v_def;
  for r in select * from (values
    ('when n.kind = ''paid'' then true', 'when n.kind in (''paid'', ''contract'') then true'),
    ('''staff'', (select jsonb_build_object(', '''contract'', (select jsonb_build_object(''tenant'', c.tenant_name, ''room'', c.room_code, ''signed_on'', (c.signed_at at time zone ''Asia/Jakarta'')::date) from public.contracts c where v_n.kind = ''contract'' and c.id::text = v_n.key), ''staff'', (select jsonb_build_object(')
  ) v (a, b) loop
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception 'notice_claim: expected one match for %', r.a;
    end if;
    v_def := replace(v_def, r.a, r.b);
  end loop;
  execute v_def;
end $do$;
