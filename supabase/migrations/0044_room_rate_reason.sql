-- Why a room has its own price: "Lebih besar", "Kamar mandi dalam", a free note …
-- Shown next to the price so the owner (and later staff) remember the reason.
alter table public.room_rates add column if not exists reason text
  check (reason is null or char_length(reason) between 1 and 80);
