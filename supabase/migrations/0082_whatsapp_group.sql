-- 0082: the invite link of the kos's own WhatsApp group, beside the WiFi.
-- Owner only, like the rest of kos_secrets. Needs 0079.
alter table public.kos_secrets add column group_link text
  check (group_link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]{10,60}$');
