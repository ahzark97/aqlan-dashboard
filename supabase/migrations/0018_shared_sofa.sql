-- A sofa in the shared area (one item, in good condition).
insert into public.facility_types (name, spec, per_room, sort_order, name_en, spec_en)
values ('Sofa', 'Area bersama', false, 97, 'Sofa', 'Shared area')
on conflict (name) do nothing;

insert into public.facility_items (facility_type_id, location_note)
select ft.id, 'Area bersama'
from public.facility_types ft
where ft.name = 'Sofa'
  and not exists (select 1 from public.facility_items fi where fi.facility_type_id = ft.id);
