-- Services (docs/SERVICES-SPEC.md): building upkeep with vendors and repeat
-- schedules (money out), and tenant services billed through Kozin (money in).

create table public.services (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('upkeep', 'tenant')),
  name text not null check (length(btrim(name)) between 2 and 60),
  vendor_name text check (vendor_name is null or length(vendor_name) <= 80),
  vendor_phone text check (vendor_phone is null or vendor_phone ~ '^62[0-9]{8,13}$'),
  repeat_months int check (repeat_months is null or repeat_months between 1 and 60),
  unit_price bigint check (unit_price is null or unit_price > 0),
  unit_label text check (unit_label is null or length(btrim(unit_label)) between 1 and 20),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  constraint services_tenant_priced check (
    kind = 'upkeep' or (unit_price is not null and unit_label is not null and repeat_months is null)
  ),
  constraint services_upkeep_unpriced check (kind = 'tenant' or (unit_price is null and unit_label is null))
);

create table public.service_jobs (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services (id) on delete restrict,
  done_on date not null,
  room_id uuid references public.rooms (id) on delete set null,
  tenancy_id uuid references public.tenancies (id) on delete restrict,
  quantity numeric(6, 1) check (quantity is null or quantity > 0),
  amount bigint not null default 0 check (amount >= 0),
  invoice_id uuid references public.invoices (id) on delete restrict,
  expense_id uuid references public.expenses (id) on delete set null,
  note text check (note is null or length(note) <= 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index service_jobs_service_idx on public.service_jobs (service_id, done_on desc);
create index service_jobs_tenancy_idx on public.service_jobs (tenancy_id);
create index service_jobs_invoice_idx on public.service_jobs (invoice_id);
create index service_jobs_expense_idx on public.service_jobs (expense_id);
create index service_jobs_room_idx on public.service_jobs (room_id);

alter table public.services enable row level security;
alter table public.service_jobs enable row level security;

create policy services_select on public.services for select to authenticated using ((select public.is_staff()));
create policy services_insert on public.services for insert to authenticated with check ((select public.is_owner()));
create policy services_update on public.services for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy services_delete on public.services for delete to authenticated using ((select public.is_owner()));

create policy service_jobs_select on public.service_jobs for select to authenticated using ((select public.is_staff()));
create policy service_jobs_insert on public.service_jobs for insert to authenticated with check ((select public.is_owner()));
create policy service_jobs_update on public.service_jobs for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy service_jobs_delete on public.service_jobs for delete to authenticated using ((select public.is_owner()));

-- A tenant service done for the current tenant: one bill, due that day.
-- Staff (penjaga) may record it too, like guest nights, so this runs with the
-- owner's rights after an is_staff() check (same as record_guest_stay).
create or replace function public.record_service_job(
  p_service_id uuid, p_tenancy_id uuid, p_done_on date, p_quantity numeric, p_note text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_service public.services;
  v_tenancy public.tenancies;
  v_qty numeric(6, 1);
  v_amount bigint;
  v_invoice uuid;
  v_months text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  v_desc text;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;
  select * into v_service from public.services where id = p_service_id;
  if not found or v_service.kind <> 'tenant' or not v_service.active then
    raise exception 'Pilih layanan yang masih aktif.';
  end if;
  select * into v_tenancy from public.tenancies where id = p_tenancy_id;
  if not found or v_tenancy.status <> 'active' then
    raise exception 'Layanan hanya bisa dicatat untuk penghuni yang sedang tinggal.';
  end if;
  if p_done_on is null or p_done_on < v_tenancy.start_date or p_done_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal layanan tidak valid.';
  end if;
  v_qty := round(p_quantity, 1);
  if v_qty is null or v_qty <= 0 or v_qty > 999 then
    raise exception 'Jumlah harus lebih dari 0.';
  end if;
  v_amount := round(v_qty * v_service.unit_price);

  v_desc := v_service.name || ' ' || trim(trailing '.' from trim(trailing '0' from v_qty::text)) || ' ' || v_service.unit_label
    || ', ' || extract(day from p_done_on)::int || ' ' || v_months[extract(month from p_done_on)::int] || ' ' || extract(year from p_done_on)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'service', v_desc, v_amount, p_done_on)
  returning id into v_invoice;

  insert into public.service_jobs (service_id, done_on, room_id, tenancy_id, quantity, amount, invoice_id, note)
  values (p_service_id, p_done_on, v_tenancy.room_id, p_tenancy_id, v_qty, v_amount, v_invoice, nullif(left(btrim(p_note), 120), ''));

  return v_invoice;
end;
$$;

-- Building upkeep done: the job, plus an expense when it cost something.
-- Owner only; runs with the caller's rights, so RLS applies.
create or replace function public.record_upkeep_job(
  p_service_id uuid, p_done_on date, p_room_id uuid, p_cost bigint, p_note text default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_service public.services;
  v_expense uuid;
  v_job uuid;
  v_room text;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  select * into v_service from public.services where id = p_service_id;
  if not found or v_service.kind <> 'upkeep' then
    raise exception 'Pilih jenis servis.';
  end if;
  if p_done_on is null or p_done_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal servis tidak valid.';
  end if;
  if p_cost is null or p_cost < 0 or p_cost > 100000000 then
    raise exception 'Biaya tidak valid.';
  end if;
  if p_room_id is not null then
    select code into v_room from public.rooms where id = p_room_id;
  end if;

  if p_cost > 0 then
    insert into public.expenses (category, description, amount, paid_on, notes, recorded_by)
    values ('perawatan',
            v_service.name || case when v_room is not null then ' kamar ' || v_room else '' end,
            p_cost, p_done_on, nullif(left(btrim(p_note), 200), ''), auth.uid())
    returning id into v_expense;
  end if;

  insert into public.service_jobs (service_id, done_on, room_id, amount, expense_id, note)
  values (p_service_id, p_done_on, p_room_id, p_cost, v_expense, nullif(left(btrim(p_note), 120), ''))
  returning id into v_job;
  return v_job;
end;
$$;

revoke execute on function public.record_service_job(uuid, uuid, date, numeric, text) from public, anon;
revoke execute on function public.record_upkeep_job(uuid, date, uuid, bigint, text) from public, anon;
grant execute on function public.record_service_job(uuid, uuid, date, numeric, text) to authenticated;
grant execute on function public.record_upkeep_job(uuid, date, uuid, bigint, text) to authenticated;
