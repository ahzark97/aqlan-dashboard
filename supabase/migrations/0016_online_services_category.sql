-- Owner request, 2026-12-21: a bill type for the app's own online services
-- (domain, payment gateway, Google Maps API, storage). Its own file because
-- a new enum value can't be used in the transaction that adds it.
alter type public.expense_category add value if not exists 'layanan_online';
