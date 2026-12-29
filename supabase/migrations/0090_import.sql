-- 0090: owners bring their own list (Excel, CSV, pasted) into Kozin
-- (docs/IMPORT-SPEC.md). The file is read on the owner's device; only checked
-- rows come here, all of them or none. An import can be undone for 7 days, as
-- long as nothing has happened with its tenants.
-- Additive: the app from before works on.

create table public.imports (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete cascade,
  file_name   text not null default '' check (char_length(file_name) <= 120),
  tenants     int not null default 0,
  rooms       int not null default 0,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  undone_at   timestamptz
);
create index imports_property_idx on public.imports (property_id);
alter table public.imports enable row level security;
revoke all on public.imports from anon, authenticated;
grant select, insert on public.imports to authenticated;
create policy imports_owner on public.imports for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy own_kos_only on public.imports as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));
create policy second_step on public.imports as restrictive for all to authenticated
  using ((select public.sees_finance())) with check ((select public.sees_finance()));

alter table public.tenants add column import_id uuid references public.imports (id) on delete set null;
alter table public.rooms add column import_id uuid references public.imports (id) on delete set null;
create index tenants_import_idx on public.tenants (import_id) where import_id is not null;
create index rooms_import_idx on public.rooms (import_id) where import_id is not null;
create trigger zz_same_kos before insert or update on public.tenants for each row execute function private.same_kos_only('import_id', 'imports');
create trigger zz_same_kos before insert or update on public.rooms for each row execute function private.same_kos_only('import_id', 'imports');

-- People who already live there come without ID photos (those can be added
-- later), and an agent isn't paid again for them. "kozin.import" is only on
-- inside import_data().
do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.enforce_move_in_rules()', 'select other_doc_label into v_label', 'if current_setting(''kozin.import'', true) = ''on'' then return new; end if; select other_doc_label into v_label'),
    ('public.agent_commission_on_check_in()', 'if new.status <> ''active'' or', 'if current_setting(''kozin.import'', true) = ''on'' or new.status <> ''active'' or')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;

-- p_rooms: [{code, floor}] rooms that don't exist yet.
-- p_rows:  [{line, name, whatsapp, room, start, rent, deposit, end, gender,
--            husband, months, household, occupation, contact, contact_phone, unpaid}]
-- Rent already due is recorded as paid, except the latest bill when "unpaid".
-- Runs with the owner's own rights, so every rule of the tables still counts.
create function public.import_data(p_file text, p_rooms jsonb, p_rows jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_import uuid;
  v_tenant uuid;
  v_stay uuid;
  v_room uuid;
  v_kept uuid;
  r jsonb;
begin
  if not public.is_owner() or not public.sees_finance() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.is_let_in() then
    raise exception 'Akses belum dibuka.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rooms) is distinct from 'array' or jsonb_typeof(p_rows) is distinct from 'array'
     or jsonb_array_length(p_rooms) > 300 or jsonb_array_length(p_rows) not between 1 and 300 then
    raise exception 'Paling banyak 300 baris sekali impor.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('impor:' || public.current_property_id()::text, 0));  -- a double tap waits, then finds the rooms taken

  insert into public.imports (file_name, tenants, rooms)
  values (left(coalesce(p_file, ''), 120), jsonb_array_length(p_rows), jsonb_array_length(p_rooms)) returning id into v_import;
  insert into public.rooms (code, floor, import_id)
  select x ->> 'code', (x ->> 'floor')::smallint, v_import from jsonb_array_elements(p_rooms) x;

  perform set_config('kozin.import', 'on', true);
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      if (r ->> 'start')::date > v_today then
        raise exception 'Tanggal masuk harus hari ini atau sebelumnya.';
      end if;
      select id into v_room from public.rooms where lower(code) = lower(r ->> 'room');
      if not found then raise exception 'Kamar tidak ditemukan.'; end if;
      if exists (select 1 from public.tenancies t where t.room_id = v_room and t.status = 'active') then
        raise exception 'Kamar ini sudah ada penghuninya.';
      end if;
      insert into public.tenants (full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone, import_id)
      values (r ->> 'name', r ->> 'whatsapp', r ->> 'occupation', r ->> 'contact', r ->> 'contact_phone', v_import) returning id into v_tenant;
      v_stay := public.start_tenancy(v_tenant, v_room, (case when r ->> 'husband' is null then 'single' else 'married_couple' end)::public.occupant_type,
        r ->> 'husband', (r ->> 'start')::date, (r ->> 'rent')::bigint, null, 0::smallint, coalesce((r ->> 'deposit')::bigint, 0), false, null,
        coalesce((r ->> 'months')::smallint, 1::smallint), (r ->> 'household')::smallint);
      if r ->> 'end' is not null or r ->> 'gender' is not null then
        update public.tenancies set end_date = (r ->> 'end')::date, tenant_gender = r ->> 'gender' where id = v_stay;
      end if;
      v_kept := null;
      if (r ->> 'unpaid')::boolean then
        select i.id into v_kept from public.invoices i
         where i.tenancy_id = v_stay and i.kind = 'rent' and i.due_date <= v_today order by i.due_date desc limit 1;
      end if;
      insert into public.payments (invoice_id, amount, paid_on, method, reference)
      select i.id, i.amount, i.due_date, 'transfer', 'Saldo awal: dari impor'
        from public.invoices i
       where i.tenancy_id = v_stay and i.due_date <= v_today and i.status = 'unpaid' and i.id is distinct from v_kept;
    exception when others then
      raise exception 'Baris %: %', r ->> 'line', sqlerrm;
    end;
  end loop;
  perform set_config('kozin.import', 'off', true);
  return v_import;
end;
$$;

-- Takes an import back out. Refused once anything else is on record for one of
-- its tenants, so real work is never lost.
create function public.undo_import(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
begin
  if not public.is_owner() or not public.sees_finance() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  perform 1 from public.imports where id = p_id and property_id = v_kos and undone_at is null and created_at > now() - interval '7 days' for update;
  if not found then
    raise exception 'Impor ini tidak bisa dibatalkan lagi.';
  end if;
  if exists (select 1 from public.tenancies t join public.tenants n on n.id = t.tenant_id
              where n.import_id = p_id and n.property_id = v_kos and (
                t.status <> 'active' or t.previous_tenancy_id is not null
                or exists (select 1 from public.invoices i join public.payments p on p.invoice_id = i.id
                            where i.tenancy_id = t.id and (p.reference is distinct from 'Saldo awal: dari impor' or p.voided_at is not null))
                or exists (select 1 from public.guest_stays x where x.tenancy_id = t.id)
                or exists (select 1 from public.service_jobs x where x.tenancy_id = t.id)
                or exists (select 1 from public.contracts x where x.tenancy_id = t.id)
                or exists (select 1 from public.handovers x where x.tenancy_id = t.id)
                or exists (select 1 from public.room_photos x where x.tenancy_id = t.id)))
     or exists (select 1 from public.tenant_documents d join public.tenants n on n.id = d.tenant_id where n.import_id = p_id)
     or exists (select 1 from public.tenants n where n.import_id = p_id and (select count(*) from public.tenancies t where t.tenant_id = n.id) <> 1) then
    raise exception 'Sudah ada pembayaran, dokumen, atau catatan baru untuk penghuni dari impor ini, jadi tidak bisa dibatalkan sekaligus.';
  end if;
  delete from public.payments p using public.invoices i, public.tenancies t, public.tenants n
   where p.invoice_id = i.id and i.tenancy_id = t.id and t.tenant_id = n.id and n.import_id = p_id and n.property_id = v_kos;
  delete from public.invoices i using public.tenancies t, public.tenants n
   where i.tenancy_id = t.id and t.tenant_id = n.id and n.import_id = p_id and n.property_id = v_kos;
  delete from public.tenancies t using public.tenants n where t.tenant_id = n.id and n.import_id = p_id and n.property_id = v_kos;
  delete from public.tenants n where n.import_id = p_id and n.property_id = v_kos;
  -- its rooms too, unless they are in use by now
  delete from public.rooms r where r.import_id = p_id and r.property_id = v_kos
     and not exists (select 1 from public.tenancies x where x.room_id = r.id)
     and not exists (select 1 from public.facility_items x where x.room_id = r.id)
     and not exists (select 1 from public.guest_stays x where x.room_id = r.id)
     and not exists (select 1 from public.service_jobs x where x.room_id = r.id)
     and not exists (select 1 from public.tasks x where x.room_id = r.id);
  update public.imports set undone_at = now() where id = p_id;
end;
$$;
revoke all on function public.import_data(text, jsonb, jsonb), public.undo_import(uuid) from public, anon;
grant execute on function public.import_data(text, jsonb, jsonb), public.undo_import(uuid) to authenticated;
