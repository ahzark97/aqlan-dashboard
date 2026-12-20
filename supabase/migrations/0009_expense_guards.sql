-- Bill Bulanan guards (Slice 6). Same idea as payments in 0007: a paid bill
-- is a record of money that left, so it can't be changed by accident.
--  * paid_on can't be in the future (Jakarta time).
--  * Once paid, amount and paid date are fixed; only an owner can mark the
--    bill unpaid again (and then fix it).
--  * The bill's identity (which standing bill, which month) never changes.

create or replace function public.guard_expense()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if new.paid_on is not null and new.paid_on > v_today then
    raise exception 'Tanggal bayar tidak boleh di masa depan.';
  end if;
  if new.description is null or length(trim(new.description)) = 0 then
    raise exception 'Isi nama tagihan.';
  end if;

  if tg_op = 'UPDATE' then
    if new.recurring_bill_id is distinct from old.recurring_bill_id
       or new.period_month is distinct from old.period_month then
      raise exception 'Bulan dan jenis tagihan tidak bisa diubah.';
    end if;
    if old.paid_on is not null and new.paid_on is null and not public.is_owner() then
      raise exception 'Hanya pemilik yang bisa membatalkan status lunas.';
    end if;
    if old.paid_on is not null and new.paid_on is not null
       and (new.amount is distinct from old.amount or new.paid_on <> old.paid_on) then
      raise exception 'Tagihan sudah lunas. Batalkan lunas dulu untuk mengubah nominal atau tanggal.';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_expense() from public, anon, authenticated;

drop trigger if exists expenses_guard on public.expenses;
create trigger expenses_guard
  before insert or update on public.expenses
  for each row execute function public.guard_expense();
