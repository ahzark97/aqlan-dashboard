-- 0056: move-in day and due day are one date (owner, 2026-12-23). For a
-- booking that hasn't moved in yet, moving the first due date also moves
-- the move-in date. Living tenants keep their real move-in date.
create or replace function public.set_due_date(p_tenancy_id uuid, p_due date)
returns integer language plpgsql set search_path = '' as $$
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
     set billing_start = (p_due - make_interval(months => v_n - 1))::date,
         start_date = case when v_t.status = 'booked' and v_n = 1 then p_due else start_date end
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
