-- Aqlan Residence: initial schema (spec v0.4, 2026-12-20)
-- Rules: RLS on every table, no anon access, roles only via public.profiles,
-- views are security_invoker, ID documents owner-only in a private bucket.
-- Money = whole rupiah (bigint). Billing anchor = move-in day (start_date).

-- =========================================================================
-- Types
-- =========================================================================
create type public.app_role       as enum ('owner', 'staff');
create type public.room_block     as enum ('family_use', 'maintenance');
create type public.occupant_type  as enum ('single', 'married_couple');
create type public.tenancy_status as enum ('booked', 'active', 'ended', 'cancelled');
create type public.doc_type       as enum ('ktp_tenant', 'ktp_husband', 'marriage_book', 'other');
create type public.invoice_kind   as enum ('rent', 'deposit', 'guest_fee', 'other');
create type public.invoice_status as enum ('unpaid', 'partial', 'paid', 'void');
create type public.payment_method as enum ('transfer', 'cash');

-- =========================================================================
-- Tables
-- =========================================================================

-- One row per app user. Created by the owner in the SQL editor, never via the API.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  role       public.app_role not null,          -- no default on purpose
  created_at timestamptz not null default now()
);

-- Single-row settings: default prices and bank details for WhatsApp messages.
create table public.property_settings (
  id                      boolean primary key default true check (id),  -- forces one row
  property_name           text   not null default 'Kost Aqlan Kemayoran',
  rate_single             bigint not null default 2100000 check (rate_single > 0),
  rate_couple             bigint not null default 2400000 check (rate_couple > 0),
  booking_dp_amount       bigint not null default 700000  check (booking_dp_amount >= 0),
  security_deposit_amount bigint not null default 500000  check (security_deposit_amount >= 0),
  guest_fee_per_night     bigint not null default 70000   check (guest_fee_per_night >= 0),
  room_size               text   not null default '3 x 6 m',
  alert_emails            text[] not null default '{}',   -- daily late-payment email
  overdue_grace_days      smallint not null default 3     check (overdue_grace_days >= 0),
  doc_retention_months    smallint not null default 6     check (doc_retention_months >= 0),
  bank_name               text,
  bank_account_number     text,
  bank_account_holder     text,
  updated_at              timestamptz not null default now()
);
insert into public.property_settings (id) values (true);

create table public.rooms (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique check (code ~ '^[0-9]-[0-9]+$'),  -- '2-5' = floor 2, room 5
  floor            smallint not null,
  has_couple_bed   boolean not null default false,   -- info only; couples may rent any room
  blocked_reason   public.room_block,                -- null = rentable
  notes            text,
  created_at       timestamptz not null default now()
);

create table public.tenants (
  id                      uuid primary key default gen_random_uuid(),
  full_name               text not null,
  whatsapp                text not null check (whatsapp ~ '^62[0-9]{8,13}$'), -- normalized
  emergency_contact_name  text,
  emergency_contact_phone text,
  occupation              text,
  notes                   text,
  created_by              uuid references public.profiles (id) default auth.uid(),
  created_at              timestamptz not null default now()
);

create table public.tenancies (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete restrict,
  room_id          uuid not null references public.rooms (id)   on delete restrict,
  occupant_type    public.occupant_type  not null default 'single',
  husband_name     text,
  status           public.tenancy_status not null default 'booked',
  start_date       date   not null,           -- move-in day = billing anchor
  end_date         date,                      -- planned or actual move-out
  notice_given_on  date,                      -- Tata Tertib §2: min. 1 month notice
  monthly_rate     bigint not null check (monthly_rate > 0),       -- agreed normal rate
  intro_rate       bigint check (intro_rate > 0),                  -- e.g. 2.000.000
  intro_months     smallint not null default 0 check (intro_months between 0 and 12),
  deposit_amount          bigint not null default 500000 check (deposit_amount >= 0),
  deposit_returned_amount bigint check (deposit_returned_amount >= 0),
  deposit_returned_on     date,
  deposit_deduction_note  text,
  previous_tenancy_id     uuid references public.tenancies (id),  -- set when tenant moved rooms
  keys_given       smallint not null default 2,  -- Tata Tertib §1: room key + wardrobe safe key
  keys_returned_on date,
  notes            text,
  created_at       timestamptz not null default now(),
  check (end_date is null or end_date > start_date),
  check (occupant_type = 'single' or husband_name is not null),
  check ((intro_months = 0) = (intro_rate is null)),
  check (deposit_returned_amount is null or deposit_returned_amount <= deposit_amount),
  check ((deposit_returned_amount is null) = (deposit_returned_on is null))
);
create unique index tenancies_one_active_per_room
  on public.tenancies (room_id)   where status = 'active';
create unique index tenancies_one_live_per_tenant
  on public.tenancies (tenant_id) where status in ('booked', 'active');

-- Metadata for files in the private 'tenant-docs' bucket.
create table public.tenant_documents (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants (id)   on delete cascade,
  tenancy_id   uuid          references public.tenancies (id) on delete cascade,
  doc_type     public.doc_type not null,
  storage_path text not null unique,          -- path inside bucket 'tenant-docs'
  uploaded_by  uuid references public.profiles (id) default auth.uid(),
  uploaded_at  timestamptz not null default now(),
  verified_by  uuid references public.profiles (id),
  verified_at  timestamptz,
  check ((verified_by is null) = (verified_at is null))
);
create index tenant_documents_tenant_idx  on public.tenant_documents (tenant_id);
create index tenant_documents_tenancy_idx on public.tenant_documents (tenancy_id);

create table public.invoices (
  id           uuid primary key default gen_random_uuid(),
  tenancy_id   uuid not null references public.tenancies (id) on delete restrict,
  kind         public.invoice_kind not null,
  period_index integer,           -- rent only: 1 = first month
  period_start date,              -- rent only
  period_end   date,              -- rent only (inclusive)
  description  text,
  amount       bigint not null check (amount > 0),
  due_date     date not null,
  status       public.invoice_status not null default 'unpaid',
  void_reason  text,
  created_at   timestamptz not null default now(),
  check ((kind = 'rent') = (period_index is not null)),
  check (kind <> 'rent' or (period_index >= 1 and period_start is not null and period_end >= period_start)),
  check (status <> 'void' or void_reason is not null)
);
create unique index invoices_one_rent_per_period
  on public.invoices (tenancy_id, period_index) where kind = 'rent';
create unique index invoices_one_deposit_per_tenancy
  on public.invoices (tenancy_id) where kind = 'deposit';
create index invoices_status_due_idx on public.invoices (status, due_date);

-- Payments are never deleted; they are voided with a reason.
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete restrict,
  amount      bigint not null check (amount > 0),
  paid_on     date not null default ((now() at time zone 'Asia/Jakarta')::date),
  method      public.payment_method not null default 'transfer',
  payer_name  text,                          -- name on the transfer (Tata Tertib §3)
  reference   text,
  proof_path  text,                          -- path inside bucket 'payment-proofs'
  recorded_by uuid not null references public.profiles (id) default auth.uid(),
  recorded_at timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   uuid references public.profiles (id),
  void_reason text,
  check ((voided_at is null) = (void_reason is null))
);
create index payments_invoice_idx on public.payments (invoice_id);

-- =========================================================================
-- Role helpers (security definer so they can read profiles under RLS)
-- =========================================================================
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('owner', 'staff')
  );
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'owner'
  );
$$;

revoke execute on function public.is_staff(), public.is_owner() from public, anon;
grant  execute on function public.is_staff(), public.is_owner() to authenticated;

-- =========================================================================
-- Rent amount and period for month n (n = 1 is the move-in month).
-- Postgres clamps month arithmetic: 31 Jan + 1 month = 28/29 Feb, and since
-- every period is computed from start_date, it returns to the 31st in March.
-- =========================================================================
create or replace function public.rent_for_period(t public.tenancies, n integer)
returns bigint language sql immutable set search_path = '' as $$
  select case when n <= t.intro_months then t.intro_rate else t.monthly_rate end;
$$;

create or replace function public.period_start(t public.tenancies, n integer)
returns date language sql immutable set search_path = '' as $$
  select (t.start_date + make_interval(months => n - 1))::date;
$$;

-- =========================================================================
-- Booking creates month-1 rent invoice + deposit invoice (both due on move-in day)
-- =========================================================================
create or replace function public.create_initial_invoices()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.invoices
    (tenancy_id, kind, period_index, period_start, period_end, amount, due_date, description)
  values
    (new.id, 'rent', 1, new.start_date,
     public.period_start(new, 2) - 1,
     public.rent_for_period(new, 1),
     new.start_date,
     case when new.previous_tenancy_id is null
          then 'Sewa bulan pertama (DP termasuk di sini)'
          else 'Sewa bulan pertama di kamar baru' end);

  -- a room move keeps the deposit already paid, so no new deposit invoice
  if new.deposit_amount > 0 and new.previous_tenancy_id is null then
    insert into public.invoices (tenancy_id, kind, amount, due_date, description)
    values (new.id, 'deposit', new.deposit_amount, new.start_date,
            'Deposit, dikembalikan saat keluar');
  end if;
  return null;
end;
$$;

create trigger tenancies_initial_invoices
  after insert on public.tenancies
  for each row execute function public.create_initial_invoices();

-- =========================================================================
-- Move-in gate: a tenancy may only become 'active' when the house rules hold
-- =========================================================================
create or replace function public.enforce_move_in_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
begin
  if new.status <> 'active' or (tg_op = 'UPDATE' and old.status = 'active') then
    return new;
  end if;

  select * into v_room from public.rooms where id = new.room_id;

  if v_room.blocked_reason is not null then
    raise exception 'Kamar % tidak disewakan (%).', v_room.code, v_room.blocked_reason;
  end if;

  if not exists (
    select 1 from public.tenant_documents d
    where d.tenant_id = new.tenant_id and d.doc_type = 'ktp_tenant'
      and d.verified_at is not null
  ) then
    raise exception 'KTP penyewa belum diunggah atau belum diverifikasi.';
  end if;

  if new.occupant_type = 'married_couple' then
    if not exists (
      select 1 from public.tenant_documents d
      where d.tenant_id = new.tenant_id and d.doc_type = 'marriage_book'
        and d.verified_at is not null
    ) then
      raise exception 'Buku nikah belum diunggah atau belum diverifikasi.';
    end if;
    if not exists (
      select 1 from public.tenant_documents d
      where d.tenant_id = new.tenant_id and d.doc_type = 'ktp_husband'
        and d.verified_at is not null
    ) then
      raise exception 'KTP suami belum diunggah atau belum diverifikasi.';
    end if;
  end if;

  return new;
end;
$$;

create trigger tenancies_move_in_rules
  before insert or update of status on public.tenancies
  for each row execute function public.enforce_move_in_rules();

-- =========================================================================
-- Invoice status follows payments
-- =========================================================================
create or replace function public.refresh_invoice_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_invoice_id uuid := new.invoice_id;
  v_paid   bigint;
  v_amount bigint;
  v_status public.invoice_status;
begin
  select amount, status into v_amount, v_status
  from public.invoices where id = v_invoice_id for update;

  if v_status = 'void' then
    return null;
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = v_invoice_id and voided_at is null;

  update public.invoices
     set status = case when v_paid >= v_amount then 'paid'
                       when v_paid > 0        then 'partial'
                       else 'unpaid' end::public.invoice_status
   where id = v_invoice_id;
  return null;
end;
$$;

create trigger payments_refresh_invoice
  after insert or update on public.payments
  for each row execute function public.refresh_invoice_status();

-- =========================================================================
-- Create every rent invoice that is due within p_horizon_days (default 7).
-- Idempotent; called each time the dashboard opens. Runs under caller's RLS.
-- =========================================================================
create or replace function public.generate_due_invoices(p_horizon_days integer default 7)
returns integer language plpgsql security invoker set search_path = '' as $$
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
    greatest(1, (extract(year  from age(v_limit, t.start_date)) * 12
               + extract(month from age(v_limit, t.start_date)))::int + 1)
  ) as s(n)
  where t.status = 'active'
    and public.period_start(t, s.n) <= v_limit
    and (t.end_date is null or public.period_start(t, s.n) < t.end_date)
  on conflict do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.generate_due_invoices(integer) from public, anon;
grant  execute on function public.generate_due_invoices(integer) to authenticated;

-- =========================================================================
-- Room move (payment rule 6): end the current tenancy and start a new one
-- in the other room on the agreed date. That date becomes the new due day.
-- Deposit carries over; unpaid future rent in the old room is voided.
-- Any credit for an overlapping paid period is settled by agreement (manual).
-- =========================================================================
create or replace function public.move_room(
  p_tenancy_id uuid, p_new_room_id uuid, p_move_date date, p_new_rate bigint default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_old    public.tenancies;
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

  update public.tenancies set status = 'ended', end_date = p_move_date
   where id = v_old.id;

  update public.invoices set status = 'void', void_reason = 'Pindah kamar'
   where tenancy_id = v_old.id and kind = 'rent' and status = 'unpaid'
     and period_start >= p_move_date;

  insert into public.tenancies
    (tenant_id, room_id, occupant_type, husband_name, status, start_date,
     monthly_rate, deposit_amount, previous_tenancy_id, keys_given, notes)
  values
    (v_old.tenant_id, p_new_room_id, v_old.occupant_type, v_old.husband_name, 'active',
     p_move_date, coalesce(p_new_rate, v_old.monthly_rate), v_old.deposit_amount,
     v_old.id, v_old.keys_given, 'Pindah kamar')
  returning id into v_new_id;

  return v_new_id;
end;
$$;

-- =========================================================================
-- Cancel a booking.
-- DP (uang muka) = paid up front to reduce the remaining rent; by agreement it
-- is NOT refunded when the tenant cancels unilaterally: the month-1 rent
-- invoice is reduced to what was paid (so it counts as income).
-- p_refund_dp = true is the exception (e.g. the owner cancels): the DP
-- payments are voided as refunded and the invoice is voided.
-- The deposit (jaminan) invoice is voided either way.
-- =========================================================================
create or replace function public.cancel_booking(
  p_tenancy_id uuid, p_reason text, p_refund_dp boolean default false)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_rent_id uuid;
  v_paid    bigint;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  update public.tenancies
     set status = 'cancelled',
         notes  = concat_ws(E'\n', notes, 'Batal: ' || p_reason)
   where id = p_tenancy_id and status = 'booked';
  if not found then
    raise exception 'Hanya pesanan (booked) yang bisa dibatalkan.';
  end if;

  select i.id, coalesce(sum(p.amount) filter (where p.voided_at is null), 0)
    into v_rent_id, v_paid
    from public.invoices i
    left join public.payments p on p.invoice_id = i.id
   where i.tenancy_id = p_tenancy_id and i.kind = 'rent' and i.period_index = 1
   group by i.id;

  if v_paid > 0 and p_refund_dp then
    update public.payments
       set voided_at = now(), voided_by = (select auth.uid()),
           void_reason = 'DP dikembalikan: ' || p_reason
     where invoice_id = v_rent_id and voided_at is null;
    update public.invoices
       set status = 'void', void_reason = 'Pesanan dibatalkan, DP dikembalikan'
     where id = v_rent_id;
  elsif v_paid > 0 then
    update public.invoices
       set amount = v_paid, status = 'paid', description = 'DP hangus (pesanan dibatalkan)'
     where id = v_rent_id;
  else
    update public.invoices
       set status = 'void', void_reason = 'Pesanan dibatalkan'
     where id = v_rent_id;
  end if;

  update public.invoices set status = 'void', void_reason = 'Pesanan dibatalkan'
   where tenancy_id = p_tenancy_id and kind = 'deposit' and status = 'unpaid';
end;
$$;

revoke execute on function public.move_room(uuid, uuid, date, bigint),
                           public.cancel_booking(uuid, text, boolean) from public, anon;
grant  execute on function public.move_room(uuid, uuid, date, bigint),
                           public.cancel_booking(uuid, text, boolean) to authenticated;

-- =========================================================================
-- Views (security_invoker so RLS of the caller applies)
-- =========================================================================
create view public.room_overview with (security_invoker = true) as
select r.id, r.code, r.floor, r.has_couple_bed, r.blocked_reason, r.notes,
       a.id          as tenancy_id,
       a.occupant_type,
       tn.full_name  as tenant_name,
       a.end_date,
       a.notice_given_on,
       b.start_date  as next_booking_start,
       case when r.blocked_reason = 'family_use'  then 'keluarga'
            when r.blocked_reason = 'maintenance' then 'perbaikan'
            when a.id is not null                 then 'terisi'
            when b.id is not null                 then 'dipesan'
            else 'kosong' end as status
from public.rooms r
left join public.tenancies a  on a.room_id = r.id and a.status = 'active'
left join public.tenants   tn on tn.id = a.tenant_id
left join lateral (
  select id, start_date from public.tenancies
  where room_id = r.id and status = 'booked'
  order by start_date limit 1
) b on true;

create view public.invoice_overview with (security_invoker = true) as
select i.id, i.kind, i.period_index, i.period_start, i.period_end, i.description,
       i.amount, i.due_date, i.status,
       case when i.status = 'paid' then 'Lunas'
            when i.status = 'void' then 'Batal'
            when (now() at time zone 'Asia/Jakarta')::date > i.due_date then 'Terlambat'
            when i.status = 'partial' then 'Kurang bayar'
            else 'Belum bayar' end as status_label,
       coalesce(p.paid, 0)            as paid_amount,
       i.amount - coalesce(p.paid, 0) as remaining,
       case when i.status in ('unpaid', 'partial')
            then greatest(0, (now() at time zone 'Asia/Jakarta')::date - i.due_date)
            else 0 end as days_late,
       i.status in ('unpaid', 'partial')
         and (now() at time zone 'Asia/Jakarta')::date > i.due_date + s.overdue_grace_days
         as needs_alert,
       t.id          as tenancy_id,
       t.occupant_type,
       r.code        as room_code,
       tn.full_name  as tenant_name,
       tn.whatsapp
from public.invoices i
join public.tenancies t  on t.id = i.tenancy_id
join public.rooms     r  on r.id = t.room_id
join public.tenants   tn on tn.id = t.tenant_id
cross join public.property_settings s
left join lateral (
  select sum(amount) as paid from public.payments
  where invoice_id = i.id and voided_at is null
) p on true;

-- =========================================================================
-- Row Level Security
-- =========================================================================
alter table public.profiles          enable row level security;
alter table public.property_settings enable row level security;
alter table public.rooms             enable row level security;
alter table public.tenants           enable row level security;
alter table public.tenancies         enable row level security;
alter table public.tenant_documents  enable row level security;
alter table public.invoices          enable row level security;
alter table public.payments          enable row level security;

-- Defense in depth: anon gets nothing at all.
revoke all on all tables in schema public from anon;

-- Data API exposure: since 2026 new Supabase projects don't expose tables
-- automatically, so the logged-in role needs explicit grants. RLS above
-- still decides which rows each user can touch.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Trigger functions run as triggers only; nobody may call them directly.
revoke execute on function public.enforce_move_in_rules(),
                           public.refresh_invoice_status(),
                           public.create_initial_invoices()
  from public, anon, authenticated;

-- profiles: read own row; owner reads all. No insert/update/delete via API.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_owner());

-- property_settings: staff read, owner update.
create policy settings_select on public.property_settings for select to authenticated
  using (public.is_staff());
create policy settings_update on public.property_settings for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- rooms, tenants, tenancies: staff read/insert/update, owner delete.
create policy rooms_select on public.rooms for select to authenticated using (public.is_staff());
create policy rooms_insert on public.rooms for insert to authenticated with check (public.is_owner());
create policy rooms_update on public.rooms for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy rooms_delete on public.rooms for delete to authenticated using (public.is_owner());

create policy tenants_select on public.tenants for select to authenticated using (public.is_staff());
create policy tenants_insert on public.tenants for insert to authenticated with check (public.is_staff());
create policy tenants_update on public.tenants for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy tenants_delete on public.tenants for delete to authenticated using (public.is_owner());

create policy tenancies_select on public.tenancies for select to authenticated using (public.is_staff());
create policy tenancies_insert on public.tenancies for insert to authenticated with check (public.is_staff());
create policy tenancies_update on public.tenancies for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy tenancies_delete on public.tenancies for delete to authenticated using (public.is_owner());

-- invoices: staff read/insert/update (void). No delete: invoices are voided.
create policy invoices_select on public.invoices for select to authenticated using (public.is_staff());
create policy invoices_insert on public.invoices for insert to authenticated with check (public.is_staff());
create policy invoices_update on public.invoices for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- payments: staff read/insert/update (void). No delete policy at all.
create policy payments_select on public.payments for select to authenticated using (public.is_staff());
create policy payments_insert on public.payments for insert to authenticated
  with check (public.is_staff() and recorded_by = (select auth.uid()));
create policy payments_update on public.payments for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- tenant_documents: owner only, every operation.
create policy tenant_documents_owner on public.tenant_documents for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- =========================================================================
-- Storage: private buckets
-- =========================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('tenant-docs',    'tenant-docs',    false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('payment-proofs', 'payment-proofs', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy tenant_docs_owner_only on storage.objects for all to authenticated
  using      (bucket_id = 'tenant-docs' and public.is_owner())
  with check (bucket_id = 'tenant-docs' and public.is_owner());

create policy payment_proofs_staff on storage.objects for all to authenticated
  using      (bucket_id = 'payment-proofs' and public.is_staff())
  with check (bucket_id = 'payment-proofs' and public.is_staff());

-- =========================================================================
-- After first login, run once in the SQL editor (not part of the migration):
--   insert into public.profiles (id, full_name, role)
--   values ('<owner auth.users id>', 'Ahza Fam', 'owner'),
--          ('<dad auth.users id>',   '<nama ayah>', 'owner');  -- dad sees everything
-- =========================================================================
