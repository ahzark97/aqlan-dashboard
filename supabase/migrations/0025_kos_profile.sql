-- Setup guide step 1, extended: business category, several kos types at
-- once, opening date, map coordinates and an optional logo. All of it is the
-- kos's own profile, kept in property_settings (one row), and can be changed
-- any time from the setup guide.

do $$ begin
  create type public.business_category as enum ('kos', 'kontrakan');
exception when duplicate_object then null; end $$;

alter table public.property_settings
  add column if not exists business_category public.business_category not null default 'kos',
  add column if not exists kos_types public.kos_type[] not null default '{}',
  add column if not exists opening_date date
    check (opening_date is null or opening_date between date '1950-01-01' and date '2100-12-31'),
  add column if not exists latitude numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  add column if not exists logo_path text;

do $$ begin
  alter table public.property_settings
    add constraint property_settings_coords_pair check ((latitude is null) = (longitude is null));
exception when duplicate_object then null; end $$;

-- Kost Aqlan takes single women and married couples.
update public.property_settings set kos_types = '{putri,pasutri}' where kos_types = '{}';

-- A couple can only move in when 'pasutri' is one of the kos's types. An
-- empty list means the setup guide hasn't been filled in yet: no limit.
create or replace function public.couples_allowed_check()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_types public.kos_type[];
begin
  select kos_types into v_types from public.property_settings limit 1;
  if new.occupant_type = 'married_couple'
     and coalesce(cardinality(v_types), 0) > 0
     and not ('pasutri' = any (v_types))
     and new.previous_tenancy_id is null
     and (tg_op = 'INSERT' or old.occupant_type is distinct from new.occupant_type) then
    raise exception 'Kos ini tidak menerima pasutri. Ubah jenis kos di Panduan setup.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

alter table public.property_settings drop column if exists kos_type;

-- Couples: wife's KTP (ktp_tenant), husband's KTP, and the marriage book OR
-- the family card (KK).
create or replace function public.enforce_move_in_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
begin
  if new.status <> 'active' or (tg_op = 'UPDATE' and old.status = 'active') then
    return new;
  end if;

  select * into v_room from public.rooms where id = new.room_id;

  if v_room.blocked_reason is not null then
    raise exception 'Kamar % tidak disewakan (%).', v_room.code, v_room.blocked_reason;
  end if;

  if not exists (
    select 1 from public.tenant_documents d
    where d.tenant_id = new.tenant_id and d.doc_type = 'ktp_tenant'
      and d.verified_at is not null
  ) then
    raise exception 'KTP penyewa belum diunggah atau belum diverifikasi.';
  end if;

  if new.occupant_type = 'married_couple' then
    if not exists (
      select 1 from public.tenant_documents d
      where d.tenant_id = new.tenant_id and d.doc_type in ('marriage_book', 'kk')
        and d.verified_at is not null
    ) then
      raise exception 'Buku nikah atau KK belum diunggah atau belum diverifikasi.';
    end if;
    if not exists (
      select 1 from public.tenant_documents d
      where d.tenant_id = new.tenant_id and d.doc_type = 'ktp_husband'
        and d.verified_at is not null
    ) then
      raise exception 'KTP suami belum diunggah atau belum diverifikasi.';
    end if;
  end if;

  return new;
end;
$$;

-- Kos logo: a small private bucket. Owners upload; staff may view.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kos-logo', 'kos-logo', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists kos_logo_owner_write on storage.objects;
create policy kos_logo_owner_write on storage.objects for all to authenticated
  using      (bucket_id = 'kos-logo' and public.is_owner())
  with check (bucket_id = 'kos-logo' and public.is_owner());

drop policy if exists kos_logo_staff_read on storage.objects;
create policy kos_logo_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'kos-logo' and public.is_staff());
