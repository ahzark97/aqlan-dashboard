-- Aqlan Residence: the 13 rooms (spec v0.2 §3)
-- Floor 1: 4 rooms, floor 2: 5 rooms, floor 3: 4 rooms.
-- Couple-size beds: 1-4, 2-5, 3-4. Room 1-4 is family use (not for rent).
insert into public.rooms (code, floor, has_couple_bed, blocked_reason, notes) values
  ('1-1', 1, false, null, null),
  ('1-2', 1, false, null, null),
  ('1-3', 1, false, null, null),
  ('1-4', 1, true,  'family_use', 'Ditempati keluarga (adik pemilik)'),
  ('2-1', 2, false, null, null),
  ('2-2', 2, false, null, null),
  ('2-3', 2, false, null, null),
  ('2-4', 2, false, null, null),
  ('2-5', 2, true,  null, null),
  ('3-1', 3, false, null, null),
  ('3-2', 3, false, null, null),
  ('3-3', 3, false, null, null),
  ('3-4', 3, true,  null, null)
on conflict (code) do nothing;
