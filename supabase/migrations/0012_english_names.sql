-- Slice 10 follow-up: English names for the lists the owner keeps
-- (facility types and standing bills), shown when the app is in English.
-- Empty name_en falls back to the Indonesian name.

alter table public.facility_types
  add column if not exists name_en text check (name_en is null or length(name_en) between 1 and 80),
  add column if not exists spec_en text check (spec_en is null or length(spec_en) <= 120);

alter table public.recurring_bills
  add column if not exists name_en text check (name_en is null or length(name_en) between 1 and 60);

update public.facility_types f set name_en = v.en, spec_en = v.spec_en
from (values
  ('Tempat tidur besi', 'Metal bed frame', null),
  ('Kasur rebonit', 'Rebonded foam mattress', '200 x 120 cm (couple rooms 200 x 160 cm)'),
  ('Bantal', 'Pillow', null),
  ('Guling', 'Bolster', null),
  ('Sprei', 'Bed sheet', null),
  ('Lemari (dengan safe)', 'Wardrobe (with safe)', null),
  ('Meja', 'Desk', null),
  ('Kursi', 'Chair', null),
  ('AC', 'Air conditioner', '3/4 HP'),
  ('Meteran listrik token', 'Prepaid electricity meter', '1300 watt'),
  ('Shower', 'Shower', 'En-suite bathroom'),
  ('Toilet duduk', 'Sitting toilet', 'En-suite bathroom'),
  ('Rak tempat sabun', 'Soap rack', 'En-suite bathroom'),
  ('Jemuran handuk', 'Towel rail', 'En-suite bathroom'),
  ('Ember', 'Bucket', null),
  ('Gayung', 'Water scoop', null),
  ('Keset', 'Doormat', null),
  ('Tempat sampah', 'Rubbish bin', null),
  ('Rak helm', 'Helmet rack', null),
  ('Jendela', 'Window', null),
  ('Ruang jemur / gudang', 'Drying room / storage', 'Shared area'),
  ('Kulkas bersama', 'Shared fridge', 'Shared area'),
  ('Router WiFi', 'WiFi router', 'Shared area'),
  ('CCTV', 'CCTV', 'Shared area')
) as v(id_name, en, spec_en)
where f.name = v.id_name and f.name_en is null;

update public.recurring_bills b set name_en = v.en
from (values
  ('Air PAM', 'Water (PAM)'),
  ('Listrik gedung (PLN)', 'Building electricity (PLN)'),
  ('Gaji penjaga kos', 'Caretaker''s pay'),
  ('Internet IndiHome', 'IndiHome internet')
) as v(id_name, en)
where b.name = v.id_name and b.name_en is null;
