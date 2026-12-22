-- Services: a bill kind for tenant services and an expense category for
-- building upkeep. Separate migration: new enum values can't be used in the
-- transaction that adds them.
alter type public.invoice_kind add value if not exists 'service';
alter type public.expense_category add value if not exists 'perawatan';
