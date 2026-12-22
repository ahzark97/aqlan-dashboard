-- 0036: forced move-out warning after 7 days late (owner decision 2026-12-22).
alter table public.property_settings alter column evict_warn_days set default 7;
update public.property_settings set evict_warn_days = 7;
