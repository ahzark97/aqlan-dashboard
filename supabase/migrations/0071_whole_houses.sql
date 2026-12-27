-- 0071: kontrakan, whole houses rented for longer than a month at a time
-- (docs/KONTRAKAN-SPEC.md). Every existing stay keeps one month per bill.
-- Needs 0058, 0063 and 0069.

alter table public.property_settings
  add column rent_months smallint not null default 1 check (rent_months between 1 and 36),
  add column renew_days  smallint not null default 60 check (renew_days between 7 and 180);  -- remind this long before a period ends
alter table public.tenancies
  add column rent_months smallint not null default 1 check (rent_months between 1 and 36),
  add column household   smallint check (household between 1 and 30);  -- people living there

-- A year's rent for a house can pass the old limit of Rp50.000.000.
do $do$
declare c record;
begin
  for c in select conrelid::regclass as tbl, conname from pg_constraint
            where contype = 'c' and conrelid in ('public.room_rates'::regclass, 'public.property_settings'::regclass)
              and pg_get_constraintdef(oid) ~ 'rate_(single|putra|couple)' and pg_get_constraintdef(oid) ~ '50000000' loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $do$;
alter table public.room_rates
  add constraint room_rates_sensible check (coalesce(rate_single, 100000) between 100000 and 1000000000
    and coalesce(rate_putra, 100000) between 100000 and 1000000000 and coalesce(rate_couple, 100000) between 100000 and 1000000000);
alter table public.property_settings
  add constraint property_settings_rates_sensible check (coalesce(rate_putra, 100000) between 100000 and 1000000000);

-- Month n of a stay becomes period n; the only place that knows its length.
create or replace function public.period_start(t public.tenancies, n integer)
returns date language sql immutable set search_path = '' as $$
  select (coalesce(t.billing_start, t.start_date) + make_interval(months => (n - 1) * coalesce(t.rent_months, 1)))::date;
$$;

-- Small edits to functions that count months themselves. Stops if one isn't
-- the version these edits were written for.
create function private.swap_text(p_name text, p_old text, p_new text)
returns void language plpgsql set search_path = '' as $$
declare v_def text;
begin
  select replace(pg_get_functiondef(p.oid), E'\r', '') into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_name;
  if (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old) <> 1 then
    raise exception '% is not the expected version', p_name;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;
select private.swap_text('set_due_date', 'make_interval(months => v_n - 1)', 'make_interval(months => (v_n - 1) * v_t.rent_months)');
select private.swap_text('move_room', 'deposit_amount, previous_tenancy_id, keys_given, notes)', 'deposit_amount, previous_tenancy_id, keys_given, notes, rent_months, household)');
select private.swap_text('move_room', 'v_old.keys_given, ''Pindah kamar'')', 'v_old.keys_given, ''Pindah kamar'', v_old.rent_months, v_old.household)');
-- Monthly fees and parking count for every month in the period.
select private.swap_text('rent_fees', 'select coalesce(sum(f.amount), 0),', 'select coalesce(sum(f.amount * t.rent_months), 0),');
select private.swap_text('rent_fees', 'to_char(f.amount, ', 'to_char(f.amount * t.rent_months, ');
select private.swap_text('rent_fees', 'sum(y.monthly_fee)::bigint as fee', 'sum(y.monthly_fee * t.rent_months)::bigint as fee');
-- The daily email says "rumah" for a kontrakan.
select private.swap_text('alert_digest', '''kos'', s.property_name,', '''kos'', s.property_name, ''category'', (select c.business_category from public.property_settings c where c.property_id = s.property_id),');
drop function private.swap_text(text, text, text);

create or replace function public.my_plan()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('property', s.property_id, 'plan', s.plan, 'comped', s.comped,
                            'trial_until', s.trial_until, 'paid_until', s.paid_until, 'can_write', public.can_write(),
                            'category', (select c.business_category from public.property_settings c where c.property_id = s.property_id))
  from public.subscriptions s where s.property_id = public.current_property_id();
$$;

-- start_tenancy with the length of a rent period. Left out, it is one month,
-- so the older site keeps working.
drop function public.start_tenancy(uuid, uuid, public.occupant_type, text, date, bigint, bigint, smallint, bigint, boolean, text);
create function public.start_tenancy(p_tenant_id uuid, p_room_id uuid, p_occupant_type public.occupant_type, p_husband_name text, p_start_date date,
  p_monthly_rate bigint, p_intro_rate bigint, p_intro_months smallint, p_deposit bigint, p_existing boolean, p_notes text default null,
  p_rent_months smallint default 1, p_household smallint default null)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_today   date := (now() at time zone 'Asia/Jakarta')::date;
  v_status  public.tenancy_status;
  v_tenancy public.tenancies;
  v_n       integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  if p_existing and p_start_date > v_today then
    raise exception 'Penghuni lama harus punya tanggal masuk hari ini atau sebelumnya.';
  end if;

  v_status := case when p_start_date <= v_today then 'active' else 'booked' end;

  insert into public.tenancies
    (tenant_id, room_id, occupant_type, husband_name, status, start_date,
     monthly_rate, intro_rate, intro_months, deposit_amount, notes, rent_months, household)
  values
    (p_tenant_id, p_room_id, p_occupant_type, nullif(trim(p_husband_name), ''), v_status, p_start_date,
     p_monthly_rate, p_intro_rate, coalesce(p_intro_months, 0), coalesce(p_deposit, 0), p_notes, coalesce(p_rent_months, 1), p_household)
  returning * into v_tenancy;

  if v_status = 'active' then
    v_n := 2;
    while public.period_start(v_tenancy, v_n) <= v_today loop
      insert into public.invoices
        (tenancy_id, kind, period_index, period_start, period_end, amount, due_date)
      values
        (v_tenancy.id, 'rent', v_n,
         public.period_start(v_tenancy, v_n),
         public.period_start(v_tenancy, v_n + 1) - 1,
         public.rent_for_period(v_tenancy, v_n),
         public.period_start(v_tenancy, v_n))
      on conflict do nothing;
      v_n := v_n + 1;
    end loop;
  end if;

  if p_existing then
    insert into public.payments (invoice_id, amount, paid_on, method, reference)
    select i.id, i.amount, i.due_date, 'transfer', 'Saldo awal: lunas sebelum aplikasi dipakai'
    from public.invoices i
    where i.tenancy_id = v_tenancy.id and i.due_date <= v_today and i.status = 'unpaid';
  end if;

  return v_tenancy.id;
end;
$$;
revoke all on function public.start_tenancy(uuid, uuid, public.occupant_type, text, date, bigint, bigint, smallint, bigint, boolean, text, smallint, smallint) from public, anon;
grant execute on function public.start_tenancy(uuid, uuid, public.occupant_type, text, date, bigint, bigint, smallint, bigint, boolean, text, smallint, smallint) to authenticated;

-- Handing a house over, when a tenant moves in and when they leave: what was
-- checked, the meter readings and the keys. Pictures stay with the items in
-- Fasilitas.
create table public.handovers (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  tenancy_id  uuid not null references public.tenancies (id) on delete cascade,
  moment      text not null check (moment in ('in', 'out')),
  done_on     date not null default (now() at time zone 'Asia/Jakarta')::date,
  items       jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30 and pg_column_size(items) < 12000),  -- [{"name", "ok", "note"}]
  power_meter text check (char_length(power_meter) <= 20),
  water_meter text check (char_length(water_meter) <= 20),
  keys        smallint check (keys between 0 and 50),
  note        text check (char_length(note) <= 500),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now(),
  unique (tenancy_id, moment)
);
create index handovers_property_idx on public.handovers (property_id);
create index handovers_created_by_idx on public.handovers (created_by);
alter table public.handovers enable row level security;
revoke all on public.handovers from anon, authenticated;
grant select, insert, update, delete on public.handovers to authenticated;
create policy own_kos_only on public.handovers as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));
create policy plan_active_insert on public.handovers as restrictive for insert to authenticated with check ((select public.can_write()));
create policy plan_active_update on public.handovers as restrictive for update to authenticated using (true) with check ((select public.can_write()));
create policy plan_active_delete on public.handovers as restrictive for delete to authenticated using ((select public.can_write()));
create policy handovers_staff on public.handovers for select to authenticated using ((select public.is_staff()));
create policy handovers_add on public.handovers for insert to authenticated with check ((select public.is_staff()));
create policy handovers_change on public.handovers for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy handovers_delete on public.handovers for delete to authenticated using ((select public.is_owner()));
create trigger zz_same_kos before insert or update on public.handovers for each row execute function private.same_kos_only('tenancy_id', 'tenancies');
