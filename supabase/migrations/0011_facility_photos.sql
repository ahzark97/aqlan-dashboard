-- Optional photo per facility item (Slice 7 follow-up).
-- Private bucket; staff and owners read and upload; files open through
-- short-lived signed URLs only.

alter table public.facility_items add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('facility-photos', 'facility-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists facility_photos_staff on storage.objects;
create policy facility_photos_staff on storage.objects for all to authenticated
  using      (bucket_id = 'facility-photos' and public.is_staff())
  with check (bucket_id = 'facility-photos' and public.is_staff());
