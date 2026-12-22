-- 0032: two more shared item types for the "Jenis barang" list (types only:
-- Kost Aqlan has neither, so no items are added), and the "promo untuk
-- semua penghuni" feature is removed (owner decision 2026-12-22).
insert into public.facility_types (name, spec, per_room, sort_order, name_en, spec_en) values
  ('Dispenser',  'Area bersama', false, 94, 'Water dispenser',  'Shared area'),
  ('Mesin cuci', 'Area bersama', false, 95, 'Washing machine', 'Shared area')
on conflict (name) do nothing;

drop function if exists public.add_rent_discount_campaign(text, text, bigint, date, integer);
