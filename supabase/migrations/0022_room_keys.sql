-- Two keys per room: the door key and the key to the safe in the wardrobe.
insert into public.facility_types (name, spec, per_room, sort_order, name_en, spec_en)
values ('Kunci pintu', '1 kunci', true, 61, 'Door key', '1 key'),
       ('Kunci safe', '1 kunci, untuk safe di lemari', true, 16, 'Safe key', '1 key, for the wardrobe safe')
on conflict (name) do nothing;

insert into public.facility_items (facility_type_id, room_id)
select ft.id, r.id
from public.facility_types ft cross join public.rooms r
where ft.name in ('Kunci pintu', 'Kunci safe')
  and not exists (select 1 from public.facility_items fi where fi.facility_type_id = ft.id and fi.room_id = r.id);
