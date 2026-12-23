-- 0050: a bill kind for fixed monthly fees (water, parking, wifi…), spec §9.
-- On its own so the value is committed before 0051 uses it in an index.
alter type public.invoice_kind add value if not exists 'monthly_fee';
