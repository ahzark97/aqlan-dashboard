-- 0095: an empty room by the day for someone who isn't a tenant
-- (docs/DAY-RENT-SPEC.md). Pro, off until the owner switches it on. Additive:
-- the app from before works on.
alter table public.property_settings
  add column day_rent_on boolean not null default false,
  add column day_rate_one bigint check (day_rate_one between 1000 and 10000000),
  add column day_rate_two bigint check (day_rate_two between 1000 and 10000000),
  add constraint property_settings_day_rent_check check (not day_rent_on or day_rate_one is not null or day_rate_two is not null);

create table public.day_rents (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  room_id      uuid not null references public.rooms (id) on delete restrict,
  guest_name   text not null check (char_length(btrim(guest_name)) between 2 and 100),
  whatsapp     text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  people       smallint not null check (people in (1, 2)),
  start_date   date not null,
  days         int not null check (days between 1 and 31),
  rate         bigint not null check (rate > 0),
  amount       bigint not null check (amount > 0),
  paid_on      date not null,  -- always paid when recorded
  method       public.payment_method not null check (method <> 'deposit'),
  note         text check (char_length(note) <= 120),
  ktp_path     text check (char_length(ktp_path) <= 300),
  cancelled_on date,
  kept         boolean not null default false,  -- cancelled, but the money stays
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  check (cancelled_on is not null or not kept)
);
create index day_rents_room_idx on public.day_rents (room_id, start_date) where cancelled_on is null;
create index day_rents_paid_idx on public.day_rents (property_id, paid_on);
create trigger zz_same_kos before insert or update on public.day_rents for each row execute function private.same_kos_only('room_id', 'rooms');

-- Read only, and only by who may see the money; written by the functions below.
alter table public.day_rents enable row level security;
revoke all on public.day_rents from anon, authenticated;
grant select on public.day_rents to authenticated;
create policy day_rents_select on public.day_rents for select to authenticated using ((select public.sees_finance()) or (select public.manages()));
create policy own_kos_only on public.day_rents as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));

-- Who has which room and when, without amounts: caretakers too, not cleaners.
create function public.day_guests(p_from date)
returns table (id uuid, room_id uuid, guest_name text, whatsapp text, people smallint, start_date date, days int)
language sql stable security definer set search_path = '' as $$
  select d.id, d.room_id, d.guest_name, d.whatsapp, d.people, d.start_date, d.days from public.day_rents d
   where public.sees_tenants() and d.property_id = public.current_property_id() and d.cancelled_on is null and d.start_date + d.days > p_from
   order by d.start_date, d.id;
$$;

create function public.set_day_rent(p_on boolean, p_one bigint, p_two bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_kos uuid := public.current_property_id();
begin
  if not public.is_owner() or not public.sees_finance() or p_on is null then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if p_on and not private.kos_has_pro(v_kos) then
    raise exception 'Sewa harian ada di paket Pro ke atas.';
  end if;
  if p_on and (select s.business_category from public.property_settings s where s.property_id = v_kos) = 'kontrakan' then
    raise exception 'Sewa harian hanya untuk kos.';
  end if;
  if p_on and p_one is null and p_two is null then
    raise exception 'Isi harga per hari dulu.';
  end if;
  update public.property_settings set day_rent_on = p_on, day_rate_one = p_one, day_rate_two = p_two where property_id = v_kos;
end;
$$;

create function public.book_day_rent(p_room_code text, p_name text, p_whatsapp text, p_people int, p_start date, p_days int, p_method text, p_note text default null, p_ktp text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_kos   uuid := public.current_property_id();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_room  public.rooms;
  v_rate  bigint;
  v_until date := p_start + p_days;
  v_busy  date;
  v_id    uuid;
begin
  if not public.manages() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if not private.kos_has_pro(v_kos) then
    raise exception 'Sewa harian ada di paket Pro ke atas.';
  end if;
  if p_people is null or p_people not in (1, 2) then
    raise exception 'Pilih 1 atau 2 orang.';
  end if;
  if p_start is null or p_start < v_today - 31 or p_start > v_today + 365 then
    raise exception 'Isi tanggal mulai yang benar.';
  end if;
  if p_days is null or p_days not between 1 and 31 then
    raise exception 'Jumlah hari harus 1 sampai 31.';
  end if;
  if p_method is null or p_method not in ('transfer', 'cash', 'qris', 'ewallet') then
    raise exception 'Cara bayar tidak dikenal.';
  end if;
  if p_ktp is not null and (p_ktp not like v_kos::text || '/harian/%' or p_ktp like '%..%') then
    raise exception 'Foto KTP tidak dikenal.';
  end if;
  select case p_people when 1 then s.day_rate_one else s.day_rate_two end into v_rate from public.property_settings s where s.property_id = v_kos and s.day_rent_on;
  if not found then
    raise exception 'Sewa harian belum dinyalakan di Pengaturan.';
  end if;
  if v_rate is null then
    raise exception 'Harga per hari untuk % orang belum diisi di Pengaturan.', p_people;
  end if;

  -- One at a time per room, together with keep_stays_apart() and record_relative_stay().
  select * into v_room from public.rooms r where r.property_id = v_kos and r.code = p_room_code for update;
  if not found then
    raise exception 'Kamar tidak ditemukan.';
  end if;
  if v_room.blocked_reason is not null then
    raise exception 'Kamar % sedang tidak disewakan.', v_room.code;
  end if;
  if exists (select 1 from public.tenancies t where t.room_id = v_room.id and t.status = 'active') then
    raise exception 'Kamar % masih ditempati.', v_room.code;
  end if;
  if exists (select 1 from public.tenancies t where t.room_id = v_room.id and t.status = 'ended' and t.end_date > p_start) then
    raise exception 'Kamar % masih ditempati.', v_room.code;
  end if;
  select t.start_date into v_busy from public.tenancies t where t.room_id = v_room.id and t.status = 'booked' and t.start_date < v_until order by t.start_date limit 1;
  if found then
    raise exception 'Kamar % sudah dipesan mulai %.', v_room.code, to_char(v_busy, 'DD-MM-YYYY');
  end if;
  if exists (select 1 from public.guest_stays g where g.room_id = v_room.id and g.cancelled_on is null and g.start_date < v_until and g.start_date + g.nights > p_start)
     or exists (select 1 from public.day_rents d where d.room_id = v_room.id and d.cancelled_on is null and d.start_date < v_until and d.start_date + d.days > p_start) then
    raise exception 'Kamar % sudah disewa harian di tanggal itu.', v_room.code;
  end if;

  insert into public.day_rents (property_id, room_id, guest_name, whatsapp, people, start_date, days, rate, amount, paid_on, method, note, ktp_path)
  values (v_kos, v_room.id, btrim(p_name), p_whatsapp, p_people, p_start, p_days, v_rate, v_rate * p_days, least(v_today, p_start), p_method::public.payment_method, nullif(btrim(p_note), ''), p_ktp)
  returning id into v_id;
  return v_id;
end;
$$;

-- p_keep: the money stays (it still counts). Returns the KTP photo to remove.
create function public.cancel_day_rent(p_id uuid, p_keep boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  if not public.manages() or p_keep is null then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  update public.day_rents set cancelled_on = (now() at time zone 'Asia/Jakarta')::date, kept = p_keep
   where id = p_id and property_id = public.current_property_id() and cancelled_on is null returning ktp_path into v_path;
  if not found then
    raise exception 'Data tidak ditemukan.';
  end if;
  return v_path;
end;
$$;

-- The photo's file is gone: forget where it was.
create function public.forget_day_ktp(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  update public.day_rents set ktp_path = null where id = p_id and property_id = public.current_property_id();
end;
$$;
revoke all on function public.day_guests(date), public.set_day_rent(boolean, bigint, bigint), public.book_day_rent(text, text, text, int, date, int, text, text, text), public.cancel_day_rent(uuid, boolean), public.forget_day_ktp(uuid) from public, anon;
grant execute on function public.day_guests(date), public.set_day_rent(boolean, bigint, bigint), public.book_day_rent(text, text, text, int, date, int, text, text, text), public.cancel_day_rent(uuid, boolean), public.forget_day_ktp(uuid) to authenticated;

-- Nobody moves in, books or stays as a relative while a guest has the room.
create function private.keep_day_rents_apart()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_from date; v_to date; v_until date;
begin
  if tg_table_name = 'guest_stays' then
    if new.room_id is null or new.cancelled_on is not null then return new; end if;
    v_from := new.start_date; v_to := new.start_date + new.nights;
  else
    if new.status not in ('active', 'booked') then return new; end if;
    if tg_op = 'UPDATE' and new.status = old.status and new.room_id = old.room_id and new.start_date = old.start_date and new.end_date is not distinct from old.end_date then return new; end if;
    v_from := greatest(new.start_date, (now() at time zone 'Asia/Jakarta')::date); v_to := coalesce(new.end_date, 'infinity'::date);
  end if;
  perform 1 from public.rooms where id = new.room_id for update;
  select max(d.start_date + d.days) into v_until from public.day_rents d
   where d.room_id = new.room_id and d.cancelled_on is null and d.start_date + d.days > v_from and d.start_date < v_to;
  if v_until is not null then
    raise exception 'Kamar ini disewa harian sampai %. Pilih tanggal mulai hari itu, atau batalkan sewa hariannya dulu.', to_char(v_until, 'DD-MM-YYYY');
  end if;
  return new;
end;
$$;
revoke all on function private.keep_day_rents_apart() from public, anon, authenticated;
create trigger tenancies_keep_day_rents_apart before insert or update on public.tenancies for each row execute function private.keep_day_rents_apart();
create trigger guest_stays_keep_day_rents_apart before insert on public.guest_stays for each row execute function private.keep_day_rents_apart();

-- Reports: paid day rents are income, on the day they were paid.
do $do$
declare
  v_def text := replace(pg_get_viewdef('public.monthly_finance'::regclass), E'\r', '');
  v_new text;
begin
  v_new := regexp_replace(v_def, 'income AS \((.*?)\), deposit_kept AS',
    'income AS ( SELECT x.month, sum(x.amt) AS amt FROM ((\1) UNION ALL SELECT (date_trunc(''month''::text, (d.paid_on)::timestamp with time zone))::date, sum(d.amount) FROM public.day_rents d WHERE d.cancelled_on IS NULL OR d.kept GROUP BY 1) x(month, amt) GROUP BY x.month), deposit_kept AS');
  if v_new = v_def then
    raise exception 'monthly_finance: income not found';
  end if;
  execute 'create or replace view public.monthly_finance with (security_invoker = true) as ' || v_new;

  v_def := replace(pg_get_functiondef('public.tip_facts()'::regprocedure), E'\r', '');
  v_new := replace(v_def, '''given'', exists (', '''day_rent'', (select s.day_rent_on or s.business_category = ''kontrakan'' from public.property_settings s where s.property_id = v_kos), ''given'', exists (');
  if (length(v_def) - length(replace(v_def, '''given'', exists (', ''))) / length('''given'', exists (') <> 1 then
    raise exception 'tip_facts(): expected one match';
  end if;
  execute v_new;
end $do$;
