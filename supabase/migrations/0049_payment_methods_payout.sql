-- 0049: more ways to pay (docs/CUSTOMIZE-SPEC.md §3, simplified).
-- 1. Payments can be QRIS or e-wallet too, with a short label (GoPay, DANA…).
-- 2. payout_accounts: up to 2 extra ways for tenants to pay, next to the main
--    bank account that stays in property_settings (so nothing needs syncing).
--    The QRIS picture itself is not stored; the owner writes a note instead.

alter type public.payment_method add value if not exists 'qris';
alter type public.payment_method add value if not exists 'ewallet';

alter table public.payments
  add column if not exists method_label text check (method_label is null or char_length(method_label) <= 30);

-- record_payment gains the method and its label. Deposit stays move-out only.
drop function if exists public.record_payment(uuid, bigint, date, text, text, text);
create or replace function public.record_payment(
  p_invoice_id uuid, p_amount bigint, p_paid_on date,
  p_payer_name text default null, p_reference text default null, p_proof_path text default null,
  p_method text default 'transfer', p_method_label text default null)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_inv    public.invoices;
  v_paid   bigint;
  v_id     uuid;
begin
  if not public.is_staff() then
    raise exception 'Tidak diizinkan.';
  end if;
  if coalesce(p_method, 'transfer') not in ('transfer', 'cash', 'qris', 'ewallet') then
    raise exception 'Cara bayar tidak dikenal.';
  end if;
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found then
    raise exception 'Tagihan tidak ditemukan.';
  end if;
  if v_inv.status = 'void' then
    raise exception 'Tagihan ini sudah dibatalkan.';
  end if;
  if v_inv.status = 'paid' then
    raise exception 'Tagihan ini sudah lunas.';
  end if;
  if p_paid_on is null or p_paid_on > v_today then
    raise exception 'Tanggal bayar tidak boleh di masa depan.';
  end if;
  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = p_invoice_id and voided_at is null;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Jumlah pembayaran harus lebih dari 0.';
  end if;
  if p_amount > v_inv.amount - v_paid then
    raise exception 'Jumlah melebihi sisa tagihan (Rp%).', replace(to_char(v_inv.amount - v_paid, 'FM999,999,999,999'), ',', '.');
  end if;
  insert into public.payments (invoice_id, amount, paid_on, payer_name, reference, proof_path, method, method_label)
  values (p_invoice_id, p_amount, p_paid_on,
          nullif(trim(p_payer_name), ''), nullif(trim(p_reference), ''), p_proof_path,
          coalesce(p_method, 'transfer')::public.payment_method,
          nullif(left(trim(p_method_label), 30), ''))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.record_payment(uuid, bigint, date, text, text, text, text, text) from public, anon;
grant execute on function public.record_payment(uuid, bigint, date, text, text, text, text, text) to authenticated, service_role;

create table if not exists public.payout_accounts (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('bank', 'ewallet', 'qris')),
  name       text not null check (char_length(btrim(name)) between 2 and 60),
  number     text check (number is null or number ~ '^[0-9]{5,30}$'),
  holder     text check (holder is null or char_length(holder) <= 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.payout_accounts enable row level security;
drop policy if exists payout_accounts_select on public.payout_accounts;
create policy payout_accounts_select on public.payout_accounts
  for select to authenticated using (public.is_staff());
drop policy if exists payout_accounts_owner_write on public.payout_accounts;
create policy payout_accounts_owner_write on public.payout_accounts
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.payout_accounts from anon;
grant select, insert, update, delete on public.payout_accounts to authenticated;

create or replace function public.payout_accounts_limit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.payout_accounts) >= 2 then
    raise exception 'Maksimal 2 cara bayar tambahan.';
  end if;
  return new;
end;
$$;
drop trigger if exists payout_accounts_limit on public.payout_accounts;
create trigger payout_accounts_limit before insert on public.payout_accounts
  for each row execute function public.payout_accounts_limit();
