-- A shoe rack for room 3-2 only (not a standard item in every room).
insert into public.facility_types (name, spec, per_room, sort_order, name_en, spec_en)
values ('Rak sepatu', 'Khusus kamar 3-2', false, 96, 'Shoe rack', 'Room 3-2 only')
on conflict (name) do nothing;

insert into public.facility_items (facility_type_id, room_id)
select ft.id, r.id
from public.facility_types ft, public.rooms r
where ft.name = 'Rak sepatu' and r.code = '3-2'
  and not exists (select 1 from public.facility_items fi where fi.facility_type_id = ft.id);
