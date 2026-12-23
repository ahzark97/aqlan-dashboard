-- 0057: payments made online through a payment gateway (Midtrans).
-- On its own because a new enum value can't be used in the same transaction.
alter type public.payment_method add value if not exists 'gateway';
