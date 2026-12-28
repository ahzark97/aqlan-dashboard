-- 0081: more than one WiFi, each for one floor (or block). The one in
-- wifi_name stays the general one. Needs 0079.
alter table public.kos_secrets add column wifi_more jsonb not null default '[]'
  check (jsonb_typeof(wifi_more) = 'array' and jsonb_array_length(wifi_more) <= 10 and octet_length(wifi_more::text) <= 4000);
