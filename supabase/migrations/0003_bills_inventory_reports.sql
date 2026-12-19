-- Aqlan Residence: monthly building bills, facility inventory, finance report
-- (spec v0.3 §6–§8). Same rules as 0001: RLS everywhere, security_invoker views.

-- =========================================================================
-- Types
-- =========================================================================
create type public.expense_category as enum
  ('listrik_gedung', 'internet', 'air_pam', 'gaji_penjaga', 'lainnya');
create type public.item_condition  as enum
  ('tersedia', 'rusak', 'perlu_perbaikan', 'perlu_penggantian');
create type public.item_event_type as enum
  ('pembelian', 'pemeriksaan', 'perbaikan', 'penggantian');

-- =========================================================================
-- Monthly building bills (Bill Bulanan)
-- =========================================================================
create table public.recurring_bills (
  id             uuid primary key default gen_random_uuid(),
  category       public.expense_category not null,
  name           text not null unique,
  default_amount bigint check (default_amount > 0),     -- null = changes every month
  due_day        smallint check (due_day between 1 and 28),
  is_active      boolean not null default true,
  notes          text
);

create table public.expenses (
  id                uuid primary key default gen_random_uuid(),
  recurring_bill_id uuid references public.recurring_bills (id) on delete set null,
  category          public.expense_category not null,
  description       text not null,
  period_month      date check (extract(day from period_month) = 1),
  amount            bigint check (amount > 0),           -- null until the bill arrives
  due_date          date,
  paid_on           date,
  proof_path        text,                                -- bucket 'payment-proofs'
  notes             text,
  recorded_by       uuid references public.profiles (id) default auth.uid(),
  created_at        timestamptz not null default now(),
  check (paid_on is null or amount is not null),
  unique (recurring_bill_id, period_month)
);
create index expenses_month_idx on public.expenses (period_month);

-- Creates this month's bill rows from recurring_bills. Idempotent.
create or replace function public.generate_monthly_bills(p_month date default null)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_month date := date_trunc('month',
                    coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date))::date;
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  insert into public.expenses
    (recurring_bill_id, category, description, period_month, amount, due_date)
  select b.id, b.category, b.name, v_month, b.default_amount,
         case when b.due_day is not null then v_month + (b.due_day - 1) end
  from public.recurring_bills b
  where b.is_active
  on conflict (recurring_bill_id, period_month) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.generate_monthly_bills(date) from public, anon;
grant  execute on function public.generate_monthly_bills(date) to authenticated;

-- =========================================================================
-- Facility inventory (Fasilitas & Inventaris)
-- =========================================================================
create table public.facility_types (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  spec       text,                         -- e.g. '200 x 120 cm', '3/4 PK'
  per_room   boolean not null default true, -- false = shared area item
  sort_order smallint not null default 0
);

create table public.facility_items (
  id               uuid primary key default gen_random_uuid(),
  facility_type_id uuid not null references public.facility_types (id) on delete restrict,
  room_id          uuid references public.rooms (id) on delete restrict,  -- null = shared area
  location_note    text,
  condition        public.item_condition not null default 'tersedia',
  purchased_on     date,
  purchase_cost    bigint check (purchase_cost >= 0),
  last_checked_on  date,
  notes            text,
  created_at       timestamptz not null default now(),
  check (room_id is not null or location_note is not null)
);
create index facility_items_room_idx on public.facility_items (room_id);

create table public.facility_events (
  id              uuid primary key default gen_random_uuid(),
  item_id         uuid not null references public.facility_items (id) on delete cascade,
  event_type      public.item_event_type not null,
  event_date      date not null default ((now() at time zone 'Asia/Jakarta')::date),
  cost            bigint not null default 0 check (cost >= 0),
  condition_after public.item_condition,
  notes           text,
  recorded_by     uuid references public.profiles (id) default auth.uid(),
  created_at      timestamptz not null default now()
);
create index facility_events_item_idx on public.facility_events (item_id, event_date);

-- An event updates the item: condition, last check, and (for replacements
-- and purchases) the purchase date and cost.
create or replace function public.apply_facility_event()
returns trigger language plpgsql set search_path = '' as $$
begin
  update public.facility_items i
     set condition       = coalesce(new.condition_after, i.condition),
         last_checked_on = greatest(coalesce(i.last_checked_on, new.event_date), new.event_date),
         purchased_on    = case when new.event_type in ('pembelian', 'penggantian')
                                then new.event_date else i.purchased_on end,
         purchase_cost   = case when new.event_type in ('pembelian', 'penggantian')
                                then new.cost else i.purchase_cost end
   where i.id = new.item_id;
  return null;
end;
$$;

create trigger facility_events_apply
  after insert on public.facility_events
  for each row execute function public.apply_facility_event();

-- =========================================================================
-- Finance report (Laporan Keuangan), per calendar month
-- Income  = rent + guest fees + other charges + forfeited DP (cash basis, by paid_on)
--         + deposit kept at move-out (deductions).
-- Deposits received are NOT income: they're owed back to the tenant.
-- Expense = building bills paid + repair/replacement costs.
-- =========================================================================
create view public.monthly_finance with (security_invoker = true) as
with income as (
  select date_trunc('month', p.paid_on)::date as month, sum(p.amount) as amt
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  where p.voided_at is null and i.kind <> 'deposit'
  group by 1
), deposit_kept as (
  select date_trunc('month', deposit_returned_on)::date as month,
         sum(deposit_amount - deposit_returned_amount) as amt
  from public.tenancies
  where deposit_returned_on is not null
  group by 1
), bills as (
  select date_trunc('month', paid_on)::date as month, sum(amount) as amt
  from public.expenses where paid_on is not null
  group by 1
), repairs as (
  select date_trunc('month', event_date)::date as month, sum(cost) as amt
  from public.facility_events where cost > 0
  group by 1
), months as (
  select month from income union select month from deposit_kept
  union select month from bills union select month from repairs
)
select m.month,
       coalesce(i.amt, 0) as income_rent_and_fees,
       coalesce(d.amt, 0) as income_deposit_kept,
       coalesce(b.amt, 0) as expense_bills,
       coalesce(r.amt, 0) as expense_repairs,
       coalesce(i.amt, 0) + coalesce(d.amt, 0) - coalesce(b.amt, 0) - coalesce(r.amt, 0) as net
from months m
left join income       i on i.month = m.month
left join deposit_kept d on d.month = m.month
left join bills        b on b.month = m.month
left join repairs      r on r.month = m.month;

-- Deposits currently held (owed back at move-out).
create view public.deposits_held with (security_invoker = true) as
select t.id as tenancy_id, r.code as room_code, tn.full_name as tenant_name,
       t.deposit_amount, t.start_date
from public.tenancies t
join public.rooms   r  on r.id = t.room_id
join public.tenants tn on tn.id = t.tenant_id
where t.status = 'active' and t.deposit_returned_on is null;

-- =========================================================================
-- RLS
-- =========================================================================
alter table public.recurring_bills enable row level security;
alter table public.expenses        enable row level security;
alter table public.facility_types  enable row level security;
alter table public.facility_items  enable row level security;
alter table public.facility_events enable row level security;
revoke all on public.recurring_bills, public.expenses, public.facility_types,
              public.facility_items, public.facility_events from anon;
revoke all on public.monthly_finance, public.deposits_held from anon;

-- Data API exposure (see 0001): explicit grants for the logged-in role.
grant select, insert, update, delete on public.recurring_bills, public.expenses,
  public.facility_types, public.facility_items, public.facility_events to authenticated;
grant select on public.monthly_finance, public.deposits_held to authenticated;

revoke execute on function public.apply_facility_event() from public, anon, authenticated;

create policy recurring_bills_select on public.recurring_bills for select to authenticated using (public.is_staff());
create policy recurring_bills_write  on public.recurring_bills for all    to authenticated using (public.is_owner()) with check (public.is_owner());

create policy expenses_select on public.expenses for select to authenticated using (public.is_staff());
create policy expenses_insert on public.expenses for insert to authenticated with check (public.is_staff());
create policy expenses_update on public.expenses for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy expenses_delete on public.expenses for delete to authenticated using (public.is_owner());

create policy facility_types_select on public.facility_types for select to authenticated using (public.is_staff());
create policy facility_types_write  on public.facility_types for all    to authenticated using (public.is_owner()) with check (public.is_owner());

create policy facility_items_select on public.facility_items for select to authenticated using (public.is_staff());
create policy facility_items_insert on public.facility_items for insert to authenticated with check (public.is_staff());
create policy facility_items_update on public.facility_items for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy facility_items_delete on public.facility_items for delete to authenticated using (public.is_owner());

-- events are a history: insert and read only
create policy facility_events_select on public.facility_events for select to authenticated using (public.is_staff());
create policy facility_events_insert on public.facility_events for insert to authenticated with check (public.is_staff());

-- =========================================================================
-- Seed: bills, standard room facilities, shared-area items
-- =========================================================================
insert into public.recurring_bills (category, name) values
  ('listrik_gedung', 'Listrik gedung (PLN)'),
  ('internet',       'Internet IndiHome'),
  ('air_pam',        'Air PAM'),
  ('gaji_penjaga',   'Gaji penjaga kos')
on conflict (name) do nothing;
-- Amounts and due days are left empty: fill them in from the Bill Bulanan page.

insert into public.facility_types (name, spec, per_room, sort_order) values
  ('Tempat tidur besi',        null,                    true,  10),
  ('Kasur rebonit',            '200 x 120 cm (kamar pasutri 200 x 160 cm)', true, 11),
  ('Bantal',                   null,                    true,  12),
  ('Guling',                   null,                    true,  13),
  ('Sprei',                    null,                    true,  14),
  ('Lemari (dengan safe)',     null,                    true,  15),
  ('Meja',                     null,                    true,  20),
  ('Kursi',                    null,                    true,  21),
  ('AC',                       '3/4 PK',                true,  30),
  ('Meteran listrik token',    '1300 watt',             true,  31),
  ('Shower',                   'Kamar mandi dalam',     true,  40),
  ('Toilet duduk',             'Kamar mandi dalam',     true,  41),
  ('Rak tempat sabun',         'Kamar mandi dalam',     true,  42),
  ('Jemuran handuk',           'Kamar mandi dalam',     true,  43),
  ('Ember',                    null,                    true,  50),
  ('Gayung',                   null,                    true,  51),
  ('Keset',                    null,                    true,  52),
  ('Tempat sampah',            null,                    true,  53),
  ('Rak helm',                 null,                    true,  54),
  ('Jendela',                  null,                    true,  60),
  ('Ruang jemur / gudang',     'Area bersama',          false, 90),
  ('Kulkas bersama',           'Area bersama',          false, 91),
  ('Router WiFi',              'Area bersama',          false, 92),
  ('CCTV',                     'Area bersama',          false, 93)
on conflict (name) do nothing;

-- One item of each per-room type in all 13 rooms.
insert into public.facility_items (facility_type_id, room_id, notes)
select ft.id, r.id,
       case when ft.name = 'Kasur rebonit' and r.has_couple_bed
            then 'Kasur pasutri 200 x 160 cm'
       end
from public.facility_types ft
cross join public.rooms r
where ft.per_room
  and not exists (select 1 from public.facility_items fi
                  where fi.facility_type_id = ft.id and fi.room_id = r.id);

insert into public.facility_items (facility_type_id, location_note)
select ft.id, 'Area bersama'
from public.facility_types ft
where not ft.per_room
  and not exists (select 1 from public.facility_items fi where fi.facility_type_id = ft.id);
