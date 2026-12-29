-- 0087: the admin, a third kind of staff, and a list of what staff changed.
--
-- An admin runs the kos day to day: tenants, bills, payments, building costs,
-- items, tasks and messages. What moves money out of sight stays with the
-- owner: prices, the bank account, discounts, late fees, voided payments,
-- deposits and move-outs, ID photos, contracts, staff, plan and backup.
-- Everything is closed to an admin unless it is opened by name below.

alter table public.profiles drop constraint profiles_staff_role_check, add constraint profiles_staff_role_check check (staff_role in ('cleaner', 'caretaker', 'admin'));
alter table public.staff_invites drop constraint staff_invites_staff_role_check, add constraint staff_invites_staff_role_check check (staff_role in ('cleaner', 'caretaker', 'admin'));

-- The owner, or an admin of this kos.
create function public.manages()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_staff()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and (p.role = 'owner' or p.staff_role = 'admin'));
$$;
revoke all on function public.manages() from public, anon;
grant execute on function public.manages() to authenticated;

-- An admin reads bills and costs to do the work. "sees_finance" on an admin
-- means the owner also shows them the reports; the app reads that column.
create or replace function public.sees_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (p.role = 'owner' or (p.role = 'staff' and (p.sees_finance or p.staff_role = 'admin')))
  ) and (select private.second_step_ok());
$$;

-- 1. Opened for an admin, one by one.
create policy admin_adds on public.invoices for insert to authenticated with check ((select public.manages()));
create policy admin_changes on public.invoices for update to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_adds on public.payments for insert to authenticated with check ((select public.manages()) and recorded_by = (select auth.uid()));
create policy admin_adds on public.expenses for insert to authenticated with check ((select public.manages()));
create policy admin_changes on public.expenses for update to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_deletes on public.tenants for delete to authenticated using ((select public.manages()));
create policy admin_reads on public.tenant_documents for select to authenticated using ((select public.manages()));
create policy admin_adds on public.tenant_documents for insert to authenticated with check ((select public.manages()));
create policy admin_changes on public.tasks for update to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_deletes on public.tasks for delete to authenticated using ((select public.manages()));
create policy admin_all on public.quick_messages for all to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_reads on public.kos_secrets for select to authenticated using ((select public.manages()));
create policy admin_writes on public.facility_types for all to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_changes on public.building_meters for update to authenticated using ((select public.manages())) with check ((select public.manages()));
create policy admin_adds on public.building_meters for insert to authenticated with check ((select public.manages()));
create policy admin_proofs_read on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and (select public.manages()));
create policy admin_proofs_add on storage.objects for insert to authenticated with check (bucket_id = 'payment-proofs' and (select public.manages()));
-- ID photos go in at move-in; only the owner opens them again.
create policy admin_docs_add on storage.objects for insert to authenticated with check (bucket_id = 'tenant-docs' and (select public.manages()));

create or replace function public.delete_facility_items(p_ids uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  v_n int;
begin
  if not public.manages() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  perform 1 from public.facility_items where id = any (p_ids) and property_id = v_kos for update;
  insert into public.expenses (property_id, category, description, period_month, amount, paid_on, notes, recorded_by)
  select v_kos, 'perawatan',
         left(ty.name || coalesce(' kamar ' || r.code, ''), 120),
         date_trunc('month', e.event_date)::date, e.cost, e.event_date, e.notes, auth.uid()
    from public.facility_events e
    join public.facility_items i on i.id = e.item_id
    join public.facility_types ty on ty.id = i.facility_type_id
    left join public.rooms r on r.id = i.room_id
   where i.id = any (p_ids) and i.property_id = v_kos and e.cost > 0;
  delete from public.facility_items where id = any (p_ids) and property_id = v_kos;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'Barang tidak ditemukan.';
  end if;
  return v_n;
end;
$$;

-- 2. What an admin may change in a row.
create or replace function private.staff_keep_to()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb; v_new jsonb; v_free text[] := tg_argv; v_admin boolean;
begin
  if auth.uid() is null or public.is_owner() then
    return new;
  end if;
  v_admin := public.manages();
  if tg_op = 'INSERT' then
    if v_admin then return new; end if;
    raise exception 'Hanya pemilik yang boleh menambah penghuni.';
  end if;
  if v_admin then
    v_free := v_free || case tg_table_name
      when 'tenancies' then array['end_date', 'notice_given_on', 'tenant_gender', 'household']
      when 'rooms' then array['electricity_meter_no'] else '{}'::text[] end;
  end if;
  v_old := to_jsonb(old) - v_free; v_new := to_jsonb(new) - v_free;
  -- Checking in a booking is staff work.
  if tg_table_name = 'tenancies' and v_old ->> 'status' = 'booked' and v_new ->> 'status' = 'active' then
    v_old := v_old - 'status'; v_new := v_new - 'status';
  end if;
  if v_old is distinct from v_new then
    raise exception 'Hanya pemilik yang boleh mengubah ini.';
  end if;
  return new;
end;
$$;

-- A bill's amount, date and "cancelled" are the owner's. Kozin's own functions
-- (parking fees, a payment coming in) run as the database and may go on.
create function private.bill_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not public.is_owner()
     and (to_jsonb(old) - 'status' is distinct from to_jsonb(new) - 'status' or new.status = 'void') then
    raise exception 'Hanya pemilik yang boleh mengubah tagihan.';
  end if;
  return new;
end;
$$;
create trigger a_bill_stays before update on public.invoices for each row execute function private.bill_stays();

-- 3. What staff changed, for the owner. Kept for a year.
create table public.staff_log (
  id          bigint generated always as identity primary key,
  property_id uuid not null references public.properties (id) on delete cascade,
  at          timestamptz not null default now(),
  who         uuid references public.profiles (id) on delete set null,
  who_name    text not null,
  about       text not null check (about in ('tenants', 'tenancies', 'payments', 'expenses')),
  what        text not null check (what in ('add', 'change', 'delete')),
  label       text not null default '',  -- a name, a cost
  amount      bigint,
  fields      text[] not null default '{}'  -- which parts changed
);
create index staff_log_idx on public.staff_log (property_id, at desc);
alter table public.staff_log enable row level security;
revoke all on public.staff_log from anon, authenticated;
grant select on public.staff_log to authenticated;
create policy staff_log_owner on public.staff_log for select to authenticated using ((select public.is_owner()));
create policy own_kos_only on public.staff_log as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));

create function private.log_staff()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_who public.profiles;
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_fields text[] := '{}';
  v_label text;
begin
  select * into v_who from public.profiles where id = auth.uid() and role = 'staff';
  if not found then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}') into v_fields
      from jsonb_each(to_jsonb(new)) n where n.value is distinct from to_jsonb(old) -> n.key and n.key <> 'updated_at';
    if v_fields = '{}' then return null; end if;
  end if;
  v_label := case tg_table_name
    when 'tenants' then v_row ->> 'full_name'
    when 'expenses' then v_row ->> 'description'
    when 'tenancies' then (select r.code || ' ' || t.full_name from public.rooms r, public.tenants t where r.id = (v_row ->> 'room_id')::uuid and t.id = (v_row ->> 'tenant_id')::uuid)
    else (select r.code || ' ' || t.full_name from public.invoices i join public.tenancies s on s.id = i.tenancy_id join public.rooms r on r.id = s.room_id join public.tenants t on t.id = s.tenant_id where i.id = (v_row ->> 'invoice_id')::uuid)
  end;
  insert into public.staff_log (property_id, who, who_name, about, what, label, amount, fields)
  values (v_who.property_id, v_who.id, v_who.full_name, tg_table_name,
          case tg_op when 'INSERT' then 'add' when 'UPDATE' then 'change' else 'delete' end,
          coalesce(left(v_label, 120), ''), case when tg_table_name in ('payments', 'expenses') then (v_row ->> 'amount')::bigint end, v_fields);
  delete from public.staff_log where property_id = v_who.property_id and at < now() - interval '1 year';
  return null;
end;
$$;
create trigger zzz_log_staff after insert or update or delete on public.tenants for each row execute function private.log_staff();
create trigger zzz_log_staff after insert or update or delete on public.tenancies for each row execute function private.log_staff();
create trigger zzz_log_staff after insert or update or delete on public.payments for each row execute function private.log_staff();
create trigger zzz_log_staff after insert or update or delete on public.expenses for each row execute function private.log_staff();

-- 4. The role is chosen by the owner, never by the person invited.
create or replace function public.set_staff_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if p_role is null or p_role not in ('cleaner', 'caretaker', 'admin') then
    raise exception 'Pilih peran staf.';
  end if;
  -- What the switch shows differs per role, so it starts off again.
  update public.profiles set staff_role = p_role, sees_finance = sees_finance and p_role = staff_role
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;
create or replace function public.set_invite_role(p_token text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() or p_role is null or p_role not in ('cleaner', 'caretaker', 'admin') then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.staff_invites set staff_role = p_role, sees_finance = sees_finance and p_role <> 'cleaner'
   where token_hash = private.invite_hash(p_token) and property_id = public.current_property_id();
  if not found then
    raise exception 'Undangan ini sudah dipakai atau dibatalkan.';
  end if;
end;
$$;
create or replace function public.staff_invite_info(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', s.property_name, 'name', i.name, 'finance', i.sees_finance, 'role', i.staff_role)
  from public.staff_invites i join public.property_settings s on s.property_id = i.property_id
  where i.token_hash = private.invite_hash(p_token) and i.expires_at > now();
$$;

grant select (staff_role) on public.staff_invites to authenticated; -- the hash of the link stays unreadable

-- 5. For the cleaner's photo reminders: also who just left, still without names.
create or replace function public.cleaner_stays()
returns table (id uuid, room_id uuid, tenant_id uuid, status public.tenancy_status, occupant_type public.occupant_type, start_date date, end_date date, notice_given_on date)
language sql stable security definer set search_path = '' as $$
  select t.id, t.room_id, null::uuid, t.status, t.occupant_type, t.start_date, t.end_date, t.notice_given_on
    from public.tenancies t
   where t.property_id = (select public.current_property_id())
     and (t.status in ('active', 'booked') or (t.status = 'ended' and t.end_date > current_date - 7))
     and (select public.is_staff()) and not (select public.sees_tenants());
$$;
