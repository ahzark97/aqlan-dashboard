-- 0015: building electricity meters, item quantities, and overnight guests.

-- -------------------------------------------------------------------------
-- 1. Item quantity, e.g. two pillows in one room. Staff may change it
--    (facility_items_update is is_staff; the guard trigger allows it).
-- -------------------------------------------------------------------------
alter table public.facility_items
  add column if not exists quantity integer not null default 1
  check (quantity between 1 and 50);

-- -------------------------------------------------------------------------
-- 2. Electricity meters that belong to the building, not to one room
--    (the main building has meters on floor 1 and floor 3).
-- -------------------------------------------------------------------------
create table if not exists public.building_meters (
  id         uuid primary key default gen_random_uuid(),
  label      text not null check (length(btrim(label)) between 1 and 60),
  meter_no   text check (meter_no ~ '^[0-9]{6,20}$'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.building_meters enable row level security;

create policy building_meters_select on public.building_meters
  for select to authenticated using ((select public.is_staff()));
create policy building_meters_insert on public.building_meters
  for insert to authenticated with check ((select public.is_owner()));
create policy building_meters_update on public.building_meters
  for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy building_meters_delete on public.building_meters
  for delete to authenticated using ((select public.is_owner()));

grant select, insert, update, delete on public.building_meters to authenticated;

insert into public.building_meters (label, sort_order)
select v.label, v.sort_order
from (values ('Bangunan utama, lantai 1', 1), ('Bangunan utama, lantai 3', 3)) as v(label, sort_order)
where not exists (select 1 from public.building_meters);

-- -------------------------------------------------------------------------
-- 3. Overnight guests: nights x rate, billed as a guest_fee invoice that is
--    due with the tenant's rent for that month.
-- -------------------------------------------------------------------------
-- The rate is property_settings.guest_fee_per_night (since 0001, default 70000).

create table if not exists public.guest_stays (
  id          uuid primary key default gen_random_uuid(),
  tenancy_id  uuid not null references public.tenancies (id) on delete restrict,
  start_date  date not null,
  nights      integer not null check (nights between 1 and 31),
  rate        bigint not null check (rate > 0),
  note        text check (note is null or length(note) <= 120),
  invoice_id  uuid not null references public.invoices (id) on delete restrict,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists guest_stays_tenancy_idx on public.guest_stays (tenancy_id, start_date desc);
alter table public.guest_stays enable row level security;

-- Staff may see that a guest stayed (dates, nights); amounts are blurred in
-- the app. Rows are only written by record_guest_stay below.
create policy guest_stays_select on public.guest_stays
  for select to authenticated using ((select public.is_staff()));
grant select on public.guest_stays to authenticated;

-- Owner or staff records a stay. Runs as definer because invoices are
-- owner-only; it checks the caller itself and only ever writes one
-- guest_fee invoice plus its guest_stays row.
create or replace function public.record_guest_stay(
  p_tenancy_id uuid,
  p_start_date date,
  p_nights integer,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenancy public.tenancies;
  v_rate bigint;
  v_due date;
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
  v_rate := coalesce(v_rate, 70000);
  if v_rate <= 0 then
    raise exception 'Biaya tamu per malam masih Rp0. Isi dulu di Pengaturan.';
  end if;
  v_last := p_start_date + (p_nights - 1);

  -- Due with the rent bill whose period covers the first night; otherwise
  -- the day after the last night.
  select i.due_date into v_due
  from public.invoices i
  where i.tenancy_id = p_tenancy_id and i.kind = 'rent' and i.status <> 'void'
    and p_start_date between i.period_start and i.period_end
  limit 1;
  v_due := coalesce(v_due, v_last + 1);

  v_desc := 'Tamu menginap ' || p_nights || ' malam, '
    || extract(day from p_start_date)::int || ' ' || v_months[extract(month from p_start_date)::int]
    || case when p_nights > 1
         then ' – ' || extract(day from v_last)::int || ' ' || v_months[extract(month from v_last)::int]
         else '' end
    || ' ' || extract(year from v_last)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'guest_fee', v_desc, v_rate * p_nights, v_due)
  returning id into v_invoice;

  insert into public.guest_stays (tenancy_id, start_date, nights, rate, note, invoice_id)
  values (p_tenancy_id, p_start_date, p_nights, v_rate, nullif(btrim(p_note), ''), v_invoice);

  return v_invoice;
end;
$$;

revoke execute on function public.record_guest_stay(uuid, date, integer, text) from public, anon;
grant execute on function public.record_guest_stay(uuid, date, integer, text) to authenticated;
