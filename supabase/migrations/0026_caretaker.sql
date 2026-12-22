-- The kos caretaker (penjaga kos), kept next to the agent commission in Pengaturan.
alter table public.property_settings
  add column if not exists caretaker_name text check (caretaker_name is null or char_length(caretaker_name) <= 80),
  add column if not exists caretaker_phone text check (caretaker_phone is null or caretaker_phone ~ '^62[0-9]{8,13}$');

update public.property_settings set caretaker_name = 'Pak Didi' where caretaker_name is null;
