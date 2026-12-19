-- Aqlan Residence: start a tenancy in one transaction (Slice 3).
--
-- Used by the "Tambah penghuni" form. Runs with the caller's rights
-- (security invoker), so RLS still decides what the user may do, and the
-- move-in trigger still demands verified KTP (+ marriage book and husband's
-- KTP for pasutri) before a tenancy can be 'active'.
--
-- p_existing = true is for tenants who already lived here before the app was
-- used: every rent month that has started by today, and the deposit, are
-- created and recorded as paid ("saldo awal"), so the app starts with a clean
-- slate and the next bill is the next due date.

create or replace function public.start_tenancy(
  p_tenant_id     uuid,
  p_room_id       uuid,
  p_occupant_type public.occupant_type,
  p_husband_name  text,
  p_start_date    date,
  p_monthly_rate  bigint,
  p_intro_rate    bigint,
  p_intro_months  smallint,
  p_deposit       bigint,
  p_existing      boolean,
  p_notes         text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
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

  -- Today or earlier: living here now. Later: a booking for that date.
  v_status := case when p_start_date <= v_today then 'active' else 'booked' end;

  insert into public.tenancies
    (tenant_id, room_id, occupant_type, husband_name, status, start_date,
     monthly_rate, intro_rate, intro_months, deposit_amount, notes)
  values
    (p_tenant_id, p_room_id, p_occupant_type, nullif(trim(p_husband_name), ''), v_status, p_start_date,
     p_monthly_rate, p_intro_rate, coalesce(p_intro_months, 0), coalesce(p_deposit, 0), p_notes)
  returning * into v_tenancy;
  -- (the insert trigger has created the month-1 rent and deposit invoices)

  if v_status = 'active' then
    -- Rent invoices for every month that has started by today.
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
    -- Opening balance: everything due so far was paid before the app existed.
    insert into public.payments (invoice_id, amount, paid_on, method, reference)
    select i.id, i.amount, i.due_date, 'transfer', 'Saldo awal: lunas sebelum aplikasi dipakai'
    from public.invoices i
    where i.tenancy_id = v_tenancy.id and i.due_date <= v_today and i.status = 'unpaid';
  end if;

  return v_tenancy.id;
end;
$$;

revoke execute on function public.start_tenancy(uuid, uuid, public.occupant_type, text, date, bigint, bigint, smallint, bigint, boolean, text)
  from public, anon;
grant execute on function public.start_tenancy(uuid, uuid, public.occupant_type, text, date, bigint, bigint, smallint, bigint, boolean, text)
  to authenticated;
