-- 0085: when a building bill counts as unusual, and photos of a room before
-- someone moves in and after they leave.

-- How much higher than usual before Kozin says so; 0 = never.
alter table public.property_settings
  add column bill_alert_percent smallint not null default 25 check (bill_alert_percent between 0 and 200);

-- The same spot twice: "in" when the tenant gets the room, "out" when they
-- leave. The pictures are in the private bucket 'facility-photos'.
create table public.room_photos (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  tenancy_id  uuid not null references public.tenancies (id) on delete cascade,
  moment      text not null check (moment in ('in', 'out')),
  spot        text not null check (char_length(spot) between 1 and 40),
  path        text not null check (char_length(path) <= 200 and path like property_id::text || '/%'),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (tenancy_id, moment, spot)
);
create index room_photos_property_idx on public.room_photos (property_id);
create index room_photos_created_by_idx on public.room_photos (created_by);
alter table public.room_photos enable row level security;
revoke all on public.room_photos from anon, authenticated;
grant select, insert, update, delete on public.room_photos to authenticated;
create policy own_kos_only on public.room_photos as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));
create policy plan_active_insert on public.room_photos as restrictive for insert to authenticated with check ((select public.can_write()));
create policy plan_active_update on public.room_photos as restrictive for update to authenticated using (true) with check ((select public.can_write()));
create policy plan_active_delete on public.room_photos as restrictive for delete to authenticated using ((select public.can_write()));
create policy room_photos_staff on public.room_photos for select to authenticated using ((select public.is_staff()));
create policy room_photos_add on public.room_photos for insert to authenticated with check ((select public.is_staff()));
-- It is proof about a deposit: after a day only the owner can change it.
create policy room_photos_change on public.room_photos for update to authenticated
  using ((select public.is_owner()) or ((select public.is_staff()) and created_at > now() - interval '1 day'))
  with check ((select public.is_staff()));
create policy room_photos_delete on public.room_photos for delete to authenticated
  using ((select public.is_owner()) or ((select public.is_staff()) and created_at > now() - interval '1 day'));
create trigger zz_same_kos before insert or update on public.room_photos for each row execute function private.same_kos_only('tenancy_id', 'tenancies');

-- The time on a photo is the server's own, also when it is taken again, and
-- a photo never moves to another stay.
create function private.stamp_room_photo() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.tenancy_id, new.moment, new.property_id) is distinct from (old.tenancy_id, old.moment, old.property_id) then
    raise exception 'Foto ini milik penghuni lain.' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' or new.path is distinct from old.path then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    -- the same photo keeps its date, also when the account that took it goes
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke all on function private.stamp_room_photo() from public, anon, authenticated;
create trigger a_stamp before insert or update on public.room_photos for each row execute function private.stamp_room_photo();

-- At most 24 photos per stay, so storage can't fill up.
create function private.limit_room_photos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.tenancies where id = new.tenancy_id for update;
  if (select count(*) from public.room_photos where tenancy_id = new.tenancy_id) >= 24 then
    raise exception 'Maksimal 24 foto untuk satu penghuni.';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_room_photos() from public, anon, authenticated;
create trigger b_limit before insert on public.room_photos for each row execute function private.limit_room_photos();
