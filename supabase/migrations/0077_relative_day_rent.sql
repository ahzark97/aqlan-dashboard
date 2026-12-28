-- 0077: a tenant's friend, brother, sister or other relative rents another,
-- empty room by the day. The owner sets the price per day for one and for two
-- people; the bill goes to the tenant, paid before the stay. Needs 0058, 0065.

alter table public.property_settings
  add column relative_day_rate_one bigint check (relative_day_rate_one between 0 and 5000000),  -- null or 0 = not offered
  add column relative_day_rate_two bigint check (relative_day_rate_two between 0 and 5000000);

alter table public.guest_stays
  add column room_id uuid references public.rooms (id) on delete restrict,  -- the other room; null = with the tenant
  add column people smallint check (people between 1 and 2),
  add column cancelled_on date,
  add constraint guest_stays_other_room check ((room_id is null) = (people is null));
create index guest_stays_room_idx on public.guest_stays (room_id, start_date) where room_id is not null;
drop trigger zz_same_kos on public.guest_stays;
create trigger zz_same_kos before insert or update on public.guest_stays for each row
  execute function private.same_kos_only('tenancy_id', 'tenancies', 'invoice_id', 'invoices', 'room_id', 'rooms');

-- p_nights days from p_start_date; the relative leaves on the day after.
-- Staff may record it too, as with overnight guests.
create function public.record_relative_stay(p_tenancy_id uuid, p_room_code text, p_start_date date, p_nights integer, p_people integer, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_kos     uuid := public.current_property_id();
  v_tenancy public.tenancies;
  v_room    public.rooms;
  v_rate    bigint;
  v_until   date;
  v_busy    date;
  v_invoice uuid;
  v_desc    text;
  v_months  text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if p_nights is null or p_nights < 1 or p_nights > 31 then
    raise exception 'Jumlah hari harus 1 sampai 31.';
  end if;
  if p_people is null or p_people not in (1, 2) then
    raise exception 'Pilih 1 atau 2 orang.';
  end if;
  if p_start_date is null then
    raise exception 'Isi tanggal mulai menginap.';
  end if;

  select * into v_tenancy from public.tenancies where property_id = v_kos and id = p_tenancy_id;
  if not found or v_tenancy.status <> 'active' then
    raise exception 'Tamu hanya bisa dicatat untuk penghuni yang sedang tinggal.';
  end if;
  if p_start_date < v_tenancy.start_date then
    raise exception 'Tanggal menginap sebelum penghuni masuk.';
  end if;

  select case p_people when 1 then relative_day_rate_one else relative_day_rate_two end into v_rate
  from public.property_settings where property_id = v_kos;
  if v_rate is null or v_rate <= 0 then
    raise exception 'Harga kerabat per hari untuk % orang belum diisi. Isi dulu di Pengaturan.', p_people;
  end if;

  -- One at a time per room, together with private.keep_stays_apart().
  select * into v_room from public.rooms where property_id = v_kos and code = p_room_code for update;
  if not found or v_room.id = v_tenancy.room_id then
    raise exception 'Pilih kamar lain yang kosong.';
  end if;
  v_until := p_start_date + p_nights;
  if v_room.blocked_reason is not null then
    raise exception 'Kamar % sedang tidak disewakan.', v_room.code;
  end if;
  if exists (select 1 from public.tenancies where room_id = v_room.id and status = 'active') then
    raise exception 'Kamar % masih ditempati.', v_room.code;
  end if;
  select start_date into v_busy from public.tenancies where room_id = v_room.id and status = 'booked' and start_date < v_until;
  if found then
    raise exception 'Kamar % sudah dipesan mulai %.', v_room.code, to_char(v_busy, 'DD-MM-YYYY');
  end if;
  if exists (select 1 from public.guest_stays where room_id = v_room.id and cancelled_on is null
             and start_date < v_until and start_date + nights > p_start_date) then
    raise exception 'Kamar % sudah dipakai kerabat lain di tanggal itu.', v_room.code;
  end if;

  v_desc := 'Kerabat sewa kamar ' || v_room.code || ', ' || p_people || ' orang, ' || p_nights || ' hari, '
    || extract(day from p_start_date)::int || ' ' || v_months[extract(month from p_start_date)::int]
    || ' – ' || extract(day from v_until)::int || ' ' || v_months[extract(month from v_until)::int]
    || ' ' || extract(year from v_until)::int
    || case when nullif(btrim(p_note), '') is not null then ' (' || left(btrim(p_note), 60) || ')' else '' end;

  insert into public.invoices (tenancy_id, kind, description, amount, due_date)
  values (p_tenancy_id, 'guest_fee', v_desc, v_rate * p_nights, p_start_date)
  returning id into v_invoice;
  insert into public.guest_stays (tenancy_id, start_date, nights, rate, note, invoice_id, room_id, people)
  values (p_tenancy_id, p_start_date, p_nights, v_rate, nullif(btrim(p_note), ''), v_invoice, v_room.id, p_people);
  return v_invoice;
end;
$$;
revoke all on function public.record_relative_stay(uuid, text, date, integer, integer, text) from public, anon;
grant execute on function public.record_relative_stay(uuid, text, date, integer, integer, text) to authenticated;

-- A stay recorded by mistake, or that isn't happening: the room is free again
-- and the bill is void. Only while nothing has been paid.
create function public.cancel_relative_stay(p_stay_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_invoice uuid;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  select invoice_id into v_invoice from public.guest_stays
  where id = p_stay_id and property_id = public.current_property_id() and room_id is not null and cancelled_on is null;
  if not found then
    raise exception 'Data tidak ditemukan.';
  end if;
  update public.invoices set status = 'void', void_reason = 'Kerabat batal menginap' where id = v_invoice and status = 'unpaid';
  if not found then
    raise exception 'Tagihannya sudah dibayar, jadi tidak bisa dibatalkan.';
  end if;
end;
$$;
revoke all on function public.cancel_relative_stay(uuid) from public, anon;
grant execute on function public.cancel_relative_stay(uuid) to authenticated;

-- A void bill (cancelled, or the tenant moved out without paying) frees the room.
create function private.free_relative_room()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.guest_stays set cancelled_on = (now() at time zone 'Asia/Jakarta')::date
  where invoice_id = new.id and room_id is not null and cancelled_on is null;
  return new;
end;
$$;
revoke all on function private.free_relative_room() from public, anon, authenticated;
create trigger invoices_free_relative_room after update of status on public.invoices
  for each row when (new.status = 'void' and old.status <> 'void' and new.kind = 'guest_fee') execute function private.free_relative_room();

-- And the other way round: no new tenant in a room a relative is using.
create function private.keep_relatives_apart()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_until date;
begin
  if new.status not in ('active', 'booked') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.status = old.status and new.room_id = old.room_id and new.start_date = old.start_date
     and new.end_date is not distinct from old.end_date then
    return new;
  end if;
  perform 1 from public.rooms where id = new.room_id for update;
  select max(start_date + nights) into v_until from public.guest_stays
  where room_id = new.room_id and cancelled_on is null
    and start_date + nights > greatest(new.start_date, (now() at time zone 'Asia/Jakarta')::date)
    and (new.end_date is null or start_date < new.end_date);
  if v_until is not null then
    raise exception 'Kamar ini dipakai kerabat penghuni sampai %. Pilih tanggal mulai hari itu.', to_char(v_until, 'DD-MM-YYYY');
  end if;
  return new;
end;
$$;
revoke all on function private.keep_relatives_apart() from public, anon, authenticated;
create trigger tenancies_keep_relatives_apart before insert or update of status, room_id, start_date, end_date on public.tenancies
  for each row execute function private.keep_relatives_apart();
