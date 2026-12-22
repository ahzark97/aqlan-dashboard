-- 0034: new enum values for late fees and forced move-out. Kept in their own
-- migration because Postgres can't use a new enum value in the same
-- transaction that adds it.
alter type public.invoice_kind   add value if not exists 'late_fee';
alter type public.payment_method add value if not exists 'deposit';
