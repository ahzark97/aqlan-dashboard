-- Slice 4: record and void payments through checked functions only.
--
-- Before this, any staff account could insert a payment of any size or edit a
-- payment row directly (amount included). Now:
--   * record_payment: staff + owners. Amount must be 1..remaining, the invoice
--     must be open, and the transfer date can't be in the future.
--   * void_payment:  owners only, with a reason. Payments are never deleted.
-- The existing trigger (refresh_invoice_status) keeps invoice status in step.

create or replace function public.record_payment(
  p_invoice_id uuid,
  p_amount     bigint,
  p_paid_on    date,
  p_payer_name text default null,
  p_reference  text default null,
  p_proof_path text default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_today  date := (now() at time zone 'Asia/Jakarta')::date;
  v_inv    public.invoices;
  v_paid   bigint;
  v_id     uuid;
begin
  if not public.is_staff() then
    raise exception 'Tidak diizinkan.';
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
    raise exception 'Tanggal transfer tidak boleh di masa depan.';
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = p_invoice_id and voided_at is null;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Jumlah pembayaran harus lebih dari 0.';
  end if;
  if p_amount > v_inv.amount - v_paid then
    raise exception 'Jumlah melebihi sisa tagihan (Rp%).', replace(to_char(v_inv.amount - v_paid, 'FM999,999,999,999'), ',', '.');
  end if;

  insert into public.payments (invoice_id, amount, paid_on, payer_name, reference, proof_path)
  values (p_invoice_id, p_amount, p_paid_on,
          nullif(trim(p_payer_name), ''), nullif(trim(p_reference), ''), p_proof_path)
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.record_payment(uuid, bigint, date, text, text, text) from public, anon;
grant  execute on function public.record_payment(uuid, bigint, date, text, text, text) to authenticated;

-- Owner only (also enforced by the owner-only UPDATE policy below).
create or replace function public.void_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa membatalkan pembayaran.';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Tulis alasan pembatalan.';
  end if;

  update public.payments
     set voided_at = now(), voided_by = auth.uid(), void_reason = trim(p_reason)
   where id = p_payment_id and voided_at is null;
  if not found then
    raise exception 'Pembayaran tidak ditemukan atau sudah dibatalkan.';
  end if;
end;
$$;
revoke execute on function public.void_payment(uuid, text) from public, anon;
grant  execute on function public.void_payment(uuid, text) to authenticated;

-- Guards on the table itself, so every path (the API, start_tenancy,
-- cancel_booking, record_payment) follows the same rules.

-- New payments: open invoice, amount within what's left, date not in future.
create or replace function public.check_new_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_inv  public.invoices;
  v_paid bigint;
begin
  select * into v_inv from public.invoices where id = new.invoice_id for update;
  if v_inv.status in ('void', 'paid') then
    raise exception 'Tagihan ini sudah % dan tidak bisa menerima pembayaran.',
      case v_inv.status when 'void' then 'dibatalkan' else 'lunas' end;
  end if;
  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = new.invoice_id and voided_at is null;
  if new.amount > v_inv.amount - v_paid then
    raise exception 'Jumlah melebihi sisa tagihan.';
  end if;
  if new.paid_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal transfer tidak boleh di masa depan.';
  end if;
  return new;
end;
$$;
create trigger payments_check_new
  before insert on public.payments
  for each row execute function public.check_new_payment();

-- Existing payments: the only allowed change is voiding, once, with a reason.
create or replace function public.guard_payment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.voided_at is not null then
    raise exception 'Pembayaran yang sudah dibatalkan tidak bisa diubah.';
  end if;
  if (new.invoice_id, new.amount, new.paid_on, new.method, new.payer_name, new.reference,
      new.proof_path, new.recorded_by, new.recorded_at)
     is distinct from
     (old.invoice_id, old.amount, old.paid_on, old.method, old.payer_name, old.reference,
      old.proof_path, old.recorded_by, old.recorded_at) then
    raise exception 'Pembayaran tidak bisa diedit. Batalkan lalu catat ulang.';
  end if;
  return new;
end;
$$;
create trigger payments_guard_change
  before update on public.payments
  for each row execute function public.guard_payment_change();

revoke execute on function public.check_new_payment(), public.guard_payment_change()
  from public, anon, authenticated;

-- Only owners may void (cancel_booking's DP refund is owner-only in the app too).
drop policy if exists payments_update on public.payments;
create policy payments_update_owner on public.payments for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
revoke delete on public.payments from authenticated;
