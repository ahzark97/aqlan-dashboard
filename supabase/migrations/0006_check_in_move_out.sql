-- Aqlan Residence: check-in and move-out (rest of Slice 3).
-- Both run with the caller's rights (security invoker), so RLS applies and
-- the move-in trigger still demands verified documents at check-in.

-- Booking -> living here. The due day stays the booked start date.
create or replace function public.check_in(p_tenancy_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_t     public.tenancies;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  select * into v_t from public.tenancies where id = p_tenancy_id for update;
  if not found or v_t.status <> 'booked' then
    raise exception 'Hanya pesanan (dipesan) yang bisa check-in.';
  end if;
  if v_t.start_date > v_today + 7 then
    raise exception 'Check-in paling cepat 7 hari sebelum tanggal masuk (%).', v_t.start_date;
  end if;
  if exists (select 1 from public.tenancies
             where room_id = v_t.room_id and status = 'active') then
    raise exception 'Kamar ini masih ditempati penghuni lain.';
  end if;

  update public.tenancies set status = 'active' where id = v_t.id;
end;
$$;

-- Living here -> moved out. Records the move-out date, keys and the deposit
-- given back (the rest is kept, and counts as income in the report).
-- Unpaid rent for months that start on or after the move-out date is voided,
-- and so is an unpaid deposit bill.
create or replace function public.move_out(
  p_tenancy_id        uuid,
  p_end_date          date,
  p_deposit_returned  bigint,
  p_deduction_note    text default null,
  p_keys_returned     boolean default true)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_t    public.tenancies;
  v_paid bigint;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mencatat penghuni keluar.';
  end if;

  select * into v_t from public.tenancies where id = p_tenancy_id for update;
  if not found or v_t.status <> 'active' then
    raise exception 'Penghuni aktif tidak ditemukan.';
  end if;
  if p_end_date <= v_t.start_date then
    raise exception 'Tanggal keluar harus setelah tanggal masuk (%).', v_t.start_date;
  end if;
  if p_end_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Catat keluar pada hari penghuni benar-benar keluar (tanggal tidak boleh di masa depan).';
  end if;
  -- Deposit actually paid: the deposit bill may sit on an earlier tenancy
  -- when the tenant moved rooms (move_room carries the deposit over).
  with recursive chain as (
    select id, previous_tenancy_id from public.tenancies where id = v_t.id
    union all
    select t.id, t.previous_tenancy_id from public.tenancies t
    join chain c on t.id = c.previous_tenancy_id
  )
  select coalesce(sum(p.amount), 0) into v_paid
    from public.invoices i
    join public.payments p on p.invoice_id = i.id and p.voided_at is null
   where i.kind = 'deposit' and i.tenancy_id in (select id from chain);
  v_paid := least(v_paid, v_t.deposit_amount);

  if p_deposit_returned is null or p_deposit_returned < 0 or p_deposit_returned > v_paid then
    raise exception 'Deposit dikembalikan harus antara 0 dan % (deposit yang sudah dibayar).', v_paid;
  end if;
  if p_deposit_returned < v_paid and coalesce(trim(p_deduction_note), '') = '' then
    raise exception 'Tulis alasan potongan deposit.';
  end if;

  update public.tenancies
     set status                  = 'ended',
         deposit_amount          = v_paid,
         end_date                = p_end_date,
         deposit_returned_amount = p_deposit_returned,
         deposit_returned_on     = p_end_date,
         deposit_deduction_note  = nullif(trim(p_deduction_note), ''),
         keys_returned_on        = case when p_keys_returned then p_end_date end
   where id = v_t.id;

  update public.invoices
     set status = 'void', void_reason = 'Penghuni keluar'
   where tenancy_id = v_t.id and status = 'unpaid'
     and ((kind = 'rent' and period_start >= p_end_date) or kind = 'deposit');
end;
$$;

revoke execute on function public.check_in(uuid),
                           public.move_out(uuid, date, bigint, text, boolean) from public, anon;
grant  execute on function public.check_in(uuid),
                           public.move_out(uuid, date, bigint, text, boolean) to authenticated;
