-- Setup wizard v2.
-- 1) Room codes are customizable: letters, digits and dashes, 1–12 chars,
--    starting and ending with a letter or digit (they appear in URLs).
--    The default the app suggests stays floor-number, e.g. 2-5.
-- 2) Per-room rent overrides (a bigger room, own bathroom …) live in their
--    own owner-only table: staff can read `rooms`, but never prices.
--    No row, or a null column = the kos-wide price from property_settings.
-- 3) add_rooms() from 0042 is dropped: the wizard inserts rooms directly
--    (rooms_insert policy = is_owner()), which also allows custom codes.

alter table public.rooms drop constraint if exists rooms_code_check;
alter table public.rooms add constraint rooms_code_check
  check (code ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,10}[A-Za-z0-9])?$');
alter table public.rooms drop constraint if exists rooms_floor_check;
alter table public.rooms add constraint rooms_floor_check check (floor between 0 and 30);

create table public.room_rates (
  room_id     uuid primary key references public.rooms(id) on delete cascade,
  rate_single integer check (rate_single between 100000 and 50000000),
  rate_putra  integer check (rate_putra  between 100000 and 50000000),
  rate_couple integer check (rate_couple between 100000 and 50000000),
  updated_at  timestamptz not null default now()
);

alter table public.room_rates enable row level security;
create policy room_rates_select on public.room_rates for select to authenticated using (public.is_owner());
create policy room_rates_insert on public.room_rates for insert to authenticated with check (public.is_owner());
create policy room_rates_update on public.room_rates for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy room_rates_delete on public.room_rates for delete to authenticated using (public.is_owner());
revoke all on public.room_rates from anon;
grant select, insert, update, delete on public.room_rates to authenticated;

drop function if exists public.add_rooms(int, int);
