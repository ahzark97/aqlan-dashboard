-- 0019: change a tenant's due date, room moves keep a paid month,
-- overnight guests pay before they stay, and an agent commission per new tenant.

-- 1. Billing anchor. Rent periods count from billing_start when set, else
--    from the move-in date, so the due date can move without changing the
--    move-in date.
alter table public.tenancies add column if not exists billing_start date;

create or replace function public.period_start(t public.tenancies, n integer)
returns date language sql immutable set search_path to '' as $$
  select (coalesce(t.billing_start, t.start_date) + make_interval(months => n - 1))::date;
$$;

create or replace function public.create_initial_invoices()
returns trigger language plpgsql set search_path to '' as $$
begin
  insert into public.invoices
    (tenancy_id, kind, period_index, period_start, period_end, amount, due_date, description)
  values
    (new.id, 'rent', 1, public.period_start(new, 1),
     public.period_start(new, 2) - 1,
     public.rent_for_period(new, 1),
     public.period_start(new, 1),
     case when new.previous_tenancy_id is null
          then 'Sewa bulan pertama (DP termasuk di sini)'
          else 'Sewa bulan pertama di kamar baru' end);

  if new.deposit_amount > 0 and new.previous_tenancy_id is null then
    insert into public.invoices (tenancy_id, kind, amount, due_date, description)
    values (new.id, 'deposit', new.deposit_amount, new.start_date,
            'Deposit, dikembalikan saat keluar');
  end if;
  return null;
end;
$$;

create or replace function public.generate_due_invoices(p_horizon_days integer default 7)
returns integer language plpgsql set search_path to '' as $$
declare
  v_limit date := (now() at time zone 'Asia/Jakarta')::date + p_horizon_days;
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  insert into public.invoices
    (tenancy_id, kind, period_index, period_start, period_end, amount, due_date)
  select t.id, 'rent', s.n,
         public.period_start(t, s.n),
         public.period_start(t, s.n + 1) - 1,
         public.rent_for_period(t, s.n),
         public.period_start(t, s.n)
  from public.tenancies t
  cross join lateral generate_series(
    1,
    greatest(1, (extract(year  from age(v_limit, coalesce(t.billing_start, t.start_date))) * 12
               + extract(month from age(v_limit, coalesce(t.billing_start, t.start_date))))::int + 1)
  ) as s(n)
  where t.status = 'active'
    and public.period_start(t, s.n) <= v_limit
    and (t.end_date is null or public.period_start(t, s.n) < t.end_date)
  on conflict do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Move a tenant's due date (owner only). Every rent bill from the first one
-- with no payment yet moves to the new schedule; paid bills stay as they are.
create or replace function public.set_due_date(p_tenancy_id uuid, p_due date)
returns integer language plpgsql set search_path to '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_t     public.tenancies;
  v_n     integer;
  v_prev  date;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah jatuh tempo.';
  end if;
  if p_due is null or p_due < v_today - 62 or p_due > v_today + 62 then
    raise exception 'Pilih tanggal jatuh tempo dalam 2 bulan dari hari ini.';
  end if;

  select * into v_t from public.tenancies where id = p_tenancy_id for update;
  if not found or v_t.status not in ('active', 'booked') then
    raise exception 'Penghuni tidak ditemukan.';
  end if;

  select min(i.period_index) into v_n
    from public.invoices i
   where i.tenancy_id = v_t.id and i.kind = 'rent' and i.status = 'unpaid'
     and not exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null);
  if v_n is null then
    select coalesce(max(i.period_index), 0) + 1 into v_n
      from public.invoices i where i.tenancy_id = v_t.id and i.kind = 'rent';
  end if;

  select max(i.period_start) into v_prev
    from public.invoices i
   where i.tenancy_id = v_t.id and i.kind = 'rent' and i.status <> 'void' and i.period_index < v_n;
  if v_prev is not null and p_due <= v_prev then
    raise exception 'Jatuh tempo baru harus setelah %.', to_char(v_prev, 'DD-MM-YYYY');
  end if;

  update public.tenancies
     set billing_start = (p_due - make_interval(months => v_n - 1))::date
   where id = v_t.id
  returning * into v_t;

  update public.invoices i
     set period_start = public.period_start(v_t, i.period_index),
         period_end   = public.period_start(v_t, i.period_index + 1) - 1,
         due_date     = public.period_start(v_t, i.period_index)
   where i.tenancy_id = v_t.id and i.kind = 'rent' and i.status = 'unpaid'
     and i.period_index >= v_n
     and not exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null);

  if v_n = 1 then
    update public.invoices set due_date = p_due
     where tenancy_id = v_t.id and kind = 'deposit' and status = 'unpaid';
  end if;
  return v_n;
end;
$$;

-- 2. Room move: when the month the tenant moves in is already paid in the
--    old room, the new room continues that schedule instead of charging a
--    second full month.
create or replace function public.move_room(p_tenancy_id uuid, p_new_room_id uuid, p_move_date date, p_new_rate bigint default null)
returns uuid language plpgsql set search_path to '' as $$
declare
  v_old    public.tenancies;
  v_cover  public.invoices;
  v_new_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  select * into v_old from public.tenancies
  where id = p_tenancy_id and status = 'active' for update;
  if not found then
    raise exception 'Penyewaan aktif tidak ditemukan.';
  end if;
  if p_move_date <= v_old.start_date then
    raise exception 'Tanggal pindah harus setelah tanggal masuk.';
  end if;

  select * into v_cover from public.invoices
   where tenancy_id = v_old.id and kind = 'rent' and status = 'paid'
     and p_move_date between period_start and period_end
   order by period_index desc limit 1;

  update public.tenancies set status = 'ended', end_date = p_move_date
   where id = v_old.id;

  update public.invoices set status = 'void', void_reason = 'Pindah kamar'
   where tenancy_id = v_old.id and kind = 'rent' and status = 'unpaid'
     and period_start >= p_move_date;

  insert into public.tenancies
    (tenant_id, room_id, occupant_type, husband_name, status, start_date, billing_start,
     monthly_rate, deposit_amount, previous_tenancy_id, keys_given, notes)
  values
    (v_old.tenant_id, p_new_room_id, v_old.occupant_type, v_old.husband_name, 'active',
     p_move_date, v_cover.period_start, coalesce(p_new_rate, v_old.monthly_rate), v_old.deposit_amount,
     v_old.id, v_old.keys_given, 'Pindah kamar')
  returning id into v_new_id;

  if v_cover.id is not null then
    update public.invoices
       set status = 'void', void_reason = 'Sudah dibayar di kamar lama'
     where tenancy_id = v_new_id and kind = 'rent' and period_index = 1;
  end if;

  return v_new_id;
end;
$$;

-- 3. Overnight guests pay before they stay: the bill is due on the first night.
create or replace function public.record_guest_stay(p_tenancy_id uuid, p_start_date date, p_nights integer, p_note text default null)
returns uuid language plpgsql security definer set search_path to '' as $$
declare
  v_tenancy public.tenancies;
  v_rate bigint;
  v_last date;
  v_invoice uuid;
  v_desc text;
  v_months text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;
  if p_nights is null or p_nights < 1 or p_nights > 31 then
    raise exception 'Jumlah malam harus 1 sampai 31.';
  end if;
  if p_start_date is null then
    raise exception 'Isi tanggal mulai menginap.';
  end if;

  select * into v_tenancy from public.tenancies where id = p_tenancy_id;
  if not found or v_tenancy.status <> 'active' then
    raise exception 'Tamu hanya bisa dicatat untuk penghuni yang sedang tinggal.';
  end if;
  if p_start_date < v_tenancy.start_date then
    raise exception 'Tanggal menginap sebelum penghuni masuk.';
  end if;

  select guest_fee_per_night into v_rate from public.property_settings limit 1;
  v_rate := coalesce(v_rate, 50000);
  if v_rate <= 0 then
    raise exception 'Biaya tamu per malam masih Rp0. Isi dulu di Pengaturan.';
  end if;
  v_last := p_start_date + (p_nights - 1);

  v_desc := 'Tamu menginap ' || p_nights || ' malam, '
    || extract(day from p_start_date)::int || ' ' || v_months[extract(month from p_start_date)::int]
    || case when p_nights > 1
         then ' – ' || extract(day from v_last)::int || ' ' || v_months[extract(month from v_last)::int]
         else '' end
    || ' ' || extract(year from v_last)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'guest_fee', v_desc, v_rate * p_nights, p_start_date)
  returning id into v_invoice;

  insert into public.guest_stays (tenancy_id, start_date, nights, rate, note, invoice_id)
  values (p_tenancy_id, p_start_date, p_nights, v_rate, nullif(btrim(p_note), ''), v_invoice);

  return v_invoice;
end;
$$;

-- 4. Agent commission: once a new tenant's first month is fully paid, the
--    commission is recorded as a paid expense, so it comes off the income.
--    Not for room moves, tenants entered as already living here, or
--    cancelled bookings. Voiding that payment removes it again.
alter type public.expense_category add value if not exists 'komisi';

alter table public.property_settings
  add column if not exists agent_commission_amount bigint not null default 500000
    check (agent_commission_amount >= 0 and agent_commission_amount <= 50000000),
  add column if not exists agent_name text not null default 'Ahza';

alter table public.expenses
  add column if not exists commission_tenancy_id uuid references public.tenancies(id) on delete set null;
create unique index if not exists expenses_one_commission_per_tenancy
  on public.expenses (commission_tenancy_id) where commission_tenancy_id is not null;

create or replace function public.agent_commission()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  v_t       public.tenancies;
  v_amt     bigint;
  v_name    text;
  v_paid_on date;
  v_room    text;
begin
  if new.kind <> 'rent' or new.period_index is distinct from 1 then
    return null;
  end if;

  if new.status = 'paid' and old.status is distinct from 'paid' then
    select * into v_t from public.tenancies where id = new.tenancy_id;
    if v_t.previous_tenancy_id is not null or v_t.status not in ('active', 'booked') then
      return null;
    end if;
    if exists (select 1 from public.payments p
                where p.invoice_id = new.id and p.voided_at is null and p.reference like 'Saldo awal%') then
      return null;
    end if;
    select agent_commission_amount, agent_name into v_amt, v_name from public.property_settings limit 1;
    if coalesce(v_amt, 0) <= 0 then
      return null;
    end if;
    select max(p.paid_on) into v_paid_on from public.payments p where p.invoice_id = new.id and p.voided_at is null;
    v_paid_on := least(coalesce(v_paid_on, (now() at time zone 'Asia/Jakarta')::date), (now() at time zone 'Asia/Jakarta')::date);
    select code into v_room from public.rooms where id = v_t.room_id;

    insert into public.expenses (category, description, period_month, amount, due_date, paid_on, commission_tenancy_id)
    values ('komisi',
            'Komisi agen' || coalesce(' ' || nullif(btrim(v_name), ''), '') || ': penghuni baru kamar ' || v_room,
            date_trunc('month', v_paid_on)::date, v_amt, v_paid_on, v_paid_on, v_t.id)
    on conflict do nothing;
  elsif old.status = 'paid' and new.status <> 'paid' then
    delete from public.expenses where commission_tenancy_id = new.tenancy_id;
  end if;
  return null;
end;
$$;

drop trigger if exists invoices_agent_commission on public.invoices;
create trigger invoices_agent_commission
  after update of status on public.invoices
  for each row execute function public.agent_commission();

revoke execute on function public.agent_commission() from public, anon, authenticated;
