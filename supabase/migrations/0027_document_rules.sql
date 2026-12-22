-- 0027: the owner chooses which tenant documents are required, optional or
-- not asked for, separately for single tenants and married couples
-- (docs/BILLING-OPTIONS-SPEC.md §4). The seed rows reproduce the rules that
-- were hard-coded until now, so nothing changes until the owner edits them.

create table if not exists public.document_requirements (
  occupant_type public.occupant_type not null,
  doc_key       text not null check (doc_key in ('ktp_tenant', 'ktp_husband', 'marriage_proof', 'other')),
  level         text not null check (level in ('required', 'optional', 'off')),
  primary key (occupant_type, doc_key),
  -- the second KTP and the proof of marriage only exist for couples
  check (occupant_type = 'married_couple' or doc_key in ('ktp_tenant', 'other'))
);

alter table public.document_requirements enable row level security;

drop policy if exists document_requirements_staff_read on public.document_requirements;
create policy document_requirements_staff_read on public.document_requirements
  for select to authenticated using (public.is_staff());

drop policy if exists document_requirements_owner_write on public.document_requirements;
create policy document_requirements_owner_write on public.document_requirements
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

revoke all on public.document_requirements from anon;
grant select, insert, update, delete on public.document_requirements to authenticated;

insert into public.document_requirements (occupant_type, doc_key, level) values
  ('single',         'ktp_tenant',     'required'),
  ('single',         'other',          'off'),
  ('married_couple', 'ktp_tenant',     'required'),
  ('married_couple', 'ktp_husband',    'required'),
  ('married_couple', 'marriage_proof', 'required'),
  ('married_couple', 'other',          'off')
on conflict do nothing;

-- Name of the owner's own extra document, e.g. "Surat keterangan kerja".
alter table public.property_settings
  add column if not exists other_doc_label text
    check (other_doc_label is null or char_length(other_doc_label) between 2 and 40);

-- The move-in check now reads the owner's rules. A missing row falls back to
-- the old rule, so a half-filled table can never let a couple in without
-- documents by accident.
create or replace function public.enforce_move_in_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_room  public.rooms;
  v_label text;
  r       record;
begin
  if new.status <> 'active' or (tg_op = 'UPDATE' and old.status = 'active') then
    return new;
  end if;

  select * into v_room from public.rooms where id = new.room_id;

  if v_room.blocked_reason is not null then
    raise exception 'Kamar % tidak disewakan (%).', v_room.code, v_room.blocked_reason;
  end if;

  select other_doc_label into v_label from public.property_settings limit 1;

  for r in
    select k.doc_key,
           coalesce(q.level,
             case when k.doc_key = 'other' then 'off'
                  when k.doc_key = 'ktp_tenant' then 'required'
                  when new.occupant_type = 'married_couple' then 'required'
                  else 'off' end) as level
    from (values ('ktp_tenant'), ('ktp_husband'), ('marriage_proof'), ('other')) as k(doc_key)
    left join public.document_requirements q
      on q.occupant_type = new.occupant_type and q.doc_key = k.doc_key
    where new.occupant_type = 'married_couple' or k.doc_key in ('ktp_tenant', 'other')
  loop
    continue when r.level <> 'required';
    if not exists (
      select 1 from public.tenant_documents d
      where d.tenant_id = new.tenant_id
        and d.verified_at is not null
        and d.doc_type = any (case r.doc_key
              when 'marriage_proof' then array['marriage_book', 'kk']::public.doc_type[]
              else array[r.doc_key]::public.doc_type[] end)
    ) then
      raise exception '% belum diunggah atau belum diverifikasi.',
        case r.doc_key
          when 'ktp_tenant'     then 'KTP penyewa'
          when 'ktp_husband'    then 'KTP suami'
          when 'marriage_proof' then 'Buku nikah atau KK'
          else coalesce(v_label, 'Dokumen lain') end;
    end if;
  end loop;

  return new;
end;
$$;
