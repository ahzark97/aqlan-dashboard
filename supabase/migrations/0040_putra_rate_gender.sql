-- Kos types Putra and Texas (campur): a separate price for single men, and
-- the single tenant's gender on each stay (couples stay null).
alter table public.property_settings
  add column if not exists rate_putra bigint check (rate_putra is null or rate_putra between 100000 and 50000000);

alter table public.tenancies
  add column if not exists tenant_gender text check (tenant_gender is null or tenant_gender in ('female', 'male'));

-- Every single tenant so far is in a Putri kos.
update public.tenancies set tenant_gender = 'female' where occupant_type = 'single' and tenant_gender is null;
