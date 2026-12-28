-- 0078: an overnight guest in the tenant's own room also says how many people
-- stay, on the bill too. The price stays per night. Needs 0077.
alter table public.guest_stays
  drop constraint guest_stays_other_room,
  drop constraint guest_stays_people_check,
  -- With the tenant: 1 to 10, or unknown for older rows. Another room: 1 or 2.
  add constraint guest_stays_people_check check (people between 1 and 10 and (room_id is null or people <= 2)),
  add constraint guest_stays_other_room check (room_id is null or people is not null);

-- The same function with one more, optional, argument, so the app that is live
-- keeps working until its next version.
drop function public.record_guest_stay(uuid, date, integer, text);
create function public.record_guest_stay(p_tenancy_id uuid, p_start_date date, p_nights integer, p_note text default null, p_people integer default null)
returns uuid language plpgsql security definer set search_path = '' as $$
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
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if p_nights is null or p_nights < 1 or p_nights > 31 then
    raise exception 'Jumlah malam harus 1 sampai 31.';
  end if;
  if p_people < 1 or p_people > 10 then
    raise exception 'Jumlah orang harus 1 sampai 10.';
  end if;
  if p_start_date is null then
    raise exception 'Isi tanggal mulai menginap.';
  end if;

  select * into v_tenancy from public.tenancies where property_id = public.current_property_id() and id = p_tenancy_id;
  if not found or v_tenancy.status <> 'active' then
    raise exception 'Tamu hanya bisa dicatat untuk penghuni yang sedang tinggal.';
  end if;
  if p_start_date < v_tenancy.start_date then
    raise exception 'Tanggal menginap sebelum penghuni masuk.';
  end if;

  select guest_fee_per_night into v_rate from public.property_settings where property_id = public.current_property_id();
  if v_rate is null or v_rate <= 0 then
    raise exception 'Biaya tamu per malam belum diisi. Isi dulu di Pengaturan.';
  end if;
  v_last := p_start_date + (p_nights - 1);

  v_desc := 'Tamu menginap ' || coalesce(p_people || ' orang, ', '') || p_nights || ' malam, '
    || extract(day from p_start_date)::int || ' ' || v_months[extract(month from p_start_date)::int]
    || case when p_nights > 1
         then ' – ' || extract(day from v_last)::int || ' ' || v_months[extract(month from v_last)::int]
         else '' end
    || ' ' || extract(year from v_last)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'guest_fee', v_desc, v_rate * p_nights, p_start_date)
  returning id into v_invoice;
  insert into public.guest_stays (tenancy_id, start_date, nights, rate, note, invoice_id, people)
  values (p_tenancy_id, p_start_date, p_nights, v_rate, nullif(btrim(p_note), ''), v_invoice, p_people);
  return v_invoice;
end;
$$;
revoke all on function public.record_guest_stay(uuid, date, integer, text, integer) from public, anon;
grant execute on function public.record_guest_stay(uuid, date, integer, text, integer) to authenticated;
