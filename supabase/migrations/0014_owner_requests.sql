-- Owner requests, 2026-12-21:
-- 1. Customer number on standing bills (IndiHome, PLN, PAM).
-- 2. Prepaid electricity meter number per room (to top up tokens).
-- 3. AC service every N months, with the technician's contact.
-- 4. No more "Rusak" condition.
-- 5. Helm rack is shared; drying area is per room; two new shared items.
-- 6. Money is owner-only: staff (cleaning) no longer read or write bills,
--    payments or building expenses.

-- 1. Standing bills ---------------------------------------------------------
alter table public.recurring_bills
  add column if not exists account_number text check (account_number is null or length(account_number) between 1 and 40),
  add column if not exists account_name text check (account_name is null or length(account_name) between 1 and 80);

-- 2. Electricity meter per room ----------------------------------------------
alter table public.rooms
  add column if not exists electricity_meter_no text check (electricity_meter_no is null or electricity_meter_no ~ '^[0-9]{6,20}$');

-- 3. AC service ---------------------------------------------------------------
alter table public.property_settings
  add column if not exists ac_service_months smallint not null default 6 check (ac_service_months between 1 and 24),
  add column if not exists ac_technician_name text check (ac_technician_name is null or length(ac_technician_name) between 1 and 80),
  add column if not exists ac_technician_phone text check (ac_technician_phone is null or ac_technician_phone ~ '^62[0-9]{8,13}$');

-- 4. No "Rusak" ---------------------------------------------------------------
update public.facility_events set condition_after = 'perlu_perbaikan' where condition_after = 'rusak';
-- Items change condition only through events (guard trigger), so this runs
-- with the trigger off for the one-off cleanup.
alter table public.facility_items disable trigger facility_items_guard;
update public.facility_items set condition = 'perlu_perbaikan' where condition = 'rusak';
alter table public.facility_items enable trigger facility_items_guard;
alter table public.facility_items drop constraint if exists facility_items_no_rusak;
alter table public.facility_items add constraint facility_items_no_rusak check (condition <> 'rusak');
alter table public.facility_events drop constraint if exists facility_events_no_rusak;
alter table public.facility_events add constraint facility_events_no_rusak check (condition_after is null or condition_after <> 'rusak');

-- 5. Shared vs per room (no history existed on these items). Shared items
--    need a location note (facility_items_check), like the existing ones.
-- Helm rack: one shared rack instead of one per room.
delete from public.facility_items
 where facility_type_id = (select id from public.facility_types where name = 'Rak helm')
   and room_id is not null;
update public.facility_types set per_room = false, sort_order = 94, spec = 'Area bersama', spec_en = 'Shared area'
 where name = 'Rak helm';
insert into public.facility_items (facility_type_id, room_id, location_note)
select id, null, 'Area bersama' from public.facility_types t
 where name = 'Rak helm'
   and not exists (select 1 from public.facility_items i where i.facility_type_id = t.id and i.room_id is null);

-- Drying area: every room has one.
delete from public.facility_items
 where facility_type_id = (select id from public.facility_types where name in ('Ruang jemur / gudang', 'Ruang jemur'))
   and room_id is null;
update public.facility_types
   set name = 'Ruang jemur', name_en = 'Drying area', spec = null, spec_en = null, per_room = true, sort_order = 55
 where name = 'Ruang jemur / gudang';
insert into public.facility_items (facility_type_id, room_id)
select t.id, r.id from public.facility_types t cross join public.rooms r
 where t.name = 'Ruang jemur'
   and not exists (select 1 from public.facility_items i where i.facility_type_id = t.id and i.room_id = r.id);

-- New shared items.
insert into public.facility_types (name, name_en, spec, spec_en, per_room, sort_order)
select v.name, v.name_en, v.spec, v.spec_en, false, v.sort_order
  from (values
    ('Tempat sampah besar', 'Large rubbish bin', 'Area bersama', 'Shared area', 95::smallint),
    ('Alat kebersihan', 'Cleaning supplies', 'Sapu, pel, ember pel', 'Broom, mop, mop bucket', 96::smallint)
  ) as v(name, name_en, spec, spec_en, sort_order)
 where not exists (select 1 from public.facility_types t where t.name = v.name);
insert into public.facility_items (facility_type_id, room_id, location_note)
select t.id, null, 'Area bersama' from public.facility_types t
 where t.name in ('Tempat sampah besar', 'Alat kebersihan')
   and not exists (select 1 from public.facility_items i where i.facility_type_id = t.id);

-- 6. Money is owner-only ------------------------------------------------------
drop policy if exists invoices_select on public.invoices;
drop policy if exists invoices_insert on public.invoices;
drop policy if exists invoices_update on public.invoices;
create policy invoices_select on public.invoices for select to authenticated using ((select public.is_owner()));
create policy invoices_insert on public.invoices for insert to authenticated with check ((select public.is_owner()));
create policy invoices_update on public.invoices for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

drop policy if exists payments_select on public.payments;
drop policy if exists payments_insert on public.payments;
create policy payments_select on public.payments for select to authenticated using ((select public.is_owner()));
create policy payments_insert on public.payments for insert to authenticated
  with check ((select public.is_owner()) and recorded_by = (select auth.uid()));

drop policy if exists expenses_select on public.expenses;
drop policy if exists expenses_insert on public.expenses;
drop policy if exists expenses_update on public.expenses;
create policy expenses_select on public.expenses for select to authenticated using ((select public.is_owner()));
create policy expenses_insert on public.expenses for insert to authenticated with check ((select public.is_owner()));
create policy expenses_update on public.expenses for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

drop policy if exists recurring_bills_select on public.recurring_bills;
create policy recurring_bills_select on public.recurring_bills for select to authenticated using ((select public.is_owner()));

-- Transfer proofs and bill receipts are money documents too.
drop policy if exists payment_proofs_staff on storage.objects;
drop policy if exists payment_proofs_owner on storage.objects;
create policy payment_proofs_owner on storage.objects for all to authenticated
  using (bucket_id = 'payment-proofs' and (select public.is_owner()))
  with check (bucket_id = 'payment-proofs' and (select public.is_owner()));
