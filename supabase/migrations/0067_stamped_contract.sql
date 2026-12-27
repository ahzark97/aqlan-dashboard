-- 0067: a signed contract with e-meterai on it. The stamp is bought and put on
-- the PDF at an official Peruri service; the owner uploads the result, and both
-- sides then download that version. Needs 0066. The signed text and signatures
-- stay as they were; only this copy can be replaced or taken away.
alter table public.contracts
  add column stamped_pdf text check (stamped_pdf ~ '^JVBERi' and char_length(stamped_pdf) <= 4200000),  -- base64, about 3 MB
  add column stamped_at  timestamptz,
  add constraint contracts_stamped_check check ((stamped_pdf is null) = (stamped_at is null) and (stamped_at is null or signed_at is not null));
-- The owner's rule: no e-meterai, may, or must. Each contract keeps the rule it
-- was sent under, so changing it later doesn't reopen old contracts.
alter table public.property_settings
  add column contract_stamp text not null default 'optional' check (contract_stamp in ('off', 'optional', 'required'));
alter table public.contracts add column needs_stamp boolean not null default false;
grant select (stamped_pdf, stamped_at, needs_stamp) on public.contracts to authenticated;
create function private.contract_stamp_rule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.needs_stamp := exists (select 1 from public.property_settings s where s.property_id = new.property_id and s.contract_stamp = 'required');
  return new;
end;
$$;
revoke all on function private.contract_stamp_rule() from public, anon, authenticated;
create trigger contracts_stamp_rule before insert on public.contracts for each row execute function private.contract_stamp_rule();

-- null takes the stamped copy away again.
create function public.set_contract_stamped(p_id uuid, p_pdf text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if p_pdf is not null and (p_pdf !~ '^JVBERi[A-Za-z0-9+/]+=*$' or char_length(p_pdf) > 4200000) then
    raise exception 'Berkasnya harus PDF, paling besar 3 MB.';
  end if;
  -- The tenant gets another 30 days on the same link to fetch this version.
  update public.contracts
     set stamped_pdf = p_pdf, stamped_at = case when p_pdf is not null then now() end,
         expires_at = case when p_pdf is not null then greatest(expires_at, now() + interval '30 days') else expires_at end
   where id = p_id and property_id = public.current_property_id() and signed_at is not null;
  if not found then
    raise exception 'Kontrak yang sudah ditandatangani tidak ditemukan.';
  end if;
end;
$$;

create function public.contract_stamped(p_token text)
returns text language sql stable security definer set search_path = '' as $$
  select c.stamped_pdf from public.contracts c
   where c.token_hash = private.invite_hash(p_token) and c.expires_at > now() and c.signed_at is not null;
$$;
revoke all on function public.set_contract_stamped(uuid, text), public.contract_stamped(text) from public, anon;
grant execute on function public.set_contract_stamped(uuid, text) to authenticated;
grant execute on function public.contract_stamped(text) to anon, authenticated;

-- The contract page also says whether there is a stamped version.
create or replace function public.contract_open(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', c.kos_name, 'room', c.room_code, 'tenant', c.tenant_name, 'body', c.body, 'rules', c.rules,
                            'fingerprint', c.fingerprint, 'owner', c.owner_name, 'owner_signature', c.owner_signature, 'sent_at', c.created_at,
                            'expires_at', c.expires_at, 'signed_name', c.signed_name, 'tenant_signature', c.tenant_signature, 'signed_at', c.signed_at,
                            'stamped_at', c.stamped_at, 'needs_stamp', c.needs_stamp)
    from public.contracts c join public.tenancies t on t.id = c.tenancy_id
   where c.token_hash = private.invite_hash(p_token) and c.expires_at > now()
     and (c.signed_at is not null or t.status in ('booked', 'active'));
$$;
