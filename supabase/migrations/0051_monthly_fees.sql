-- 0051: fixed monthly fees paid by tenants (spec §9, way 2).
-- The owner defines a fee once (name, amount, all rooms or chosen rooms).
-- Every new rent bill gets one fee bill per fee next to it, same period and
-- due date, so rent totals stay rent and each fee shows as its own line.
-- Only rent periods starting on or after the fee's start date are charged:
-- adding a fee never backdates charges onto old months.

create table if not exists public.monthly_fees (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 2 and 40),
  amount     bigint not null check (amount > 0 and amount <= 10000000),
  all_rooms  boolean not null default true,
  active     boolean not null default true,
  starts_on  date not null default ((now() at time zone 'Asia/Jakarta')::date),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.monthly_fee_rooms (
  fee_id  uuid not null references public.monthly_fees (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  primary key (fee_id, room_id)
);
create index if not exists monthly_fee_rooms_room_idx on public.monthly_fee_rooms (room_id);

alter table public.monthly_fees enable row level security;
alter table public.monthly_fee_rooms enable row level security;
drop policy if exists monthly_fees_select on public.monthly_fees;
create policy monthly_fees_select on public.monthly_fees for select to authenticated using (public.is_staff());
drop policy if exists monthly_fees_owner_write on public.monthly_fees;
create policy monthly_fees_owner_write on public.monthly_fees for all to authenticated using (public.is_owner()) with check (public.is_owner());
drop policy if exists monthly_fee_rooms_select on public.monthly_fee_rooms;
create policy monthly_fee_rooms_select on public.monthly_fee_rooms for select to authenticated using (public.is_staff());
drop policy if exists monthly_fee_rooms_owner_write on public.monthly_fee_rooms;
create policy monthly_fee_rooms_owner_write on public.monthly_fee_rooms for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.monthly_fees, public.monthly_fee_rooms from anon;
grant select, insert, update, delete on public.monthly_fees, public.monthly_fee_rooms to authenticated;

alter table public.invoices
  add column if not exists monthly_fee_id uuid references public.monthly_fees (id) on delete set null;
create unique index if not exists invoices_one_fee_per_period
  on public.invoices (tenancy_id, monthly_fee_id, period_start)
  where kind = 'monthly_fee' and monthly_fee_id is not null;

-- A new rent bill brings its monthly fees along.
create or replace function public.add_monthly_fees()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.invoices (tenancy_id, kind, period_start, period_end, description, amount, due_date, monthly_fee_id)
  select new.tenancy_id, 'monthly_fee', new.period_start, new.period_end, f.name, f.amount, new.due_date, f.id
  from public.monthly_fees f
  join public.tenancies t on t.id = new.tenancy_id
  where f.active
    and new.period_start >= f.starts_on
    and (f.all_rooms or exists (select 1 from public.monthly_fee_rooms fr where fr.fee_id = f.id and fr.room_id = t.room_id))
  on conflict do nothing;
  return null;
end;
$$;
drop trigger if exists invoices_add_monthly_fees on public.invoices;
create trigger invoices_add_monthly_fees after insert on public.invoices
  for each row when (new.kind = 'rent') execute function public.add_monthly_fees();

-- A cancelled rent bill takes its unpaid fee bills with it.
create or replace function public.void_monthly_fees()
returns trigger language plpgsql set search_path = '' as $$
begin
  update public.invoices i
     set status = 'void', void_reason = 'Ikut batal bersama tagihan sewa.'
   where i.kind = 'monthly_fee'
     and i.tenancy_id = new.tenancy_id
     and i.period_start = new.period_start
     and i.status = 'unpaid'
     and not exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null);
  return null;
end;
$$;
drop trigger if exists invoices_void_monthly_fees on public.invoices;
create trigger invoices_void_monthly_fees after update of status on public.invoices
  for each row when (new.kind = 'rent' and new.status = 'void' and old.status is distinct from 'void')
  execute function public.void_monthly_fees();
