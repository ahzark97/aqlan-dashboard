-- Tenant service bills write 4,5 kg (Indonesian decimal comma), not 4.5 kg.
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

  v_desc := v_service.name || ' ' || replace(trim(trailing '.' from trim(trailing '0' from v_qty::text)), '.', ',') || ' ' || v_service.unit_label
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
