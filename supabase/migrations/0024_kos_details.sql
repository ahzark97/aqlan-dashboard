-- Setup wizard, step 1: kos details. Address and kos type join the name.
-- Kos type 'pasutri' means the kos takes married couples; only then can a
-- tenant be added as a couple, and the existing rule applies (marriage book
-- and the husband's KTP required). Kost Aqlan already houses couples, so it
-- starts as 'pasutri'.
do $$ begin
  create type public.kos_type as enum ('putri', 'putra', 'campur', 'pasutri');
exception when duplicate_object then null; end $$;

alter table public.property_settings
  add column if not exists property_address text
    check (property_address is null or char_length(property_address) between 5 and 300),
  add column if not exists kos_type public.kos_type;

update public.property_settings set kos_type = 'pasutri' where kos_type is null;

-- A couple can only move in when the kos takes couples. A room move
-- (previous_tenancy_id set) is the same couple, so it is not re-checked.
create or replace function public.couples_allowed_check()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.occupant_type = 'married_couple'
     and coalesce((select kos_type from public.property_settings limit 1), 'pasutri') <> 'pasutri'
     and new.previous_tenancy_id is null
     and (tg_op = 'INSERT' or old.occupant_type is distinct from new.occupant_type) then
    raise exception 'Kos ini tidak menerima pasutri. Ubah jenis kos di Panduan setup.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists tenancies_couples_allowed on public.tenancies;
create trigger tenancies_couples_allowed
  before insert or update of occupant_type on public.tenancies
  for each row execute function public.couples_allowed_check();
