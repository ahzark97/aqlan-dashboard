-- 0086: two kinds of staff, and staff can no longer change rent or deposits by
-- talking to the database directly (docs/ROLES-SPEC.md).
--
-- Everyone who is staff now becomes a caretaker and keeps what the app gives
-- them today. A cleaner works on rooms, items, photos and tasks, and sees no
-- tenants. "admin" comes later, with a history of changes.

alter table public.profiles
  add column staff_role text not null default 'caretaker' check (staff_role in ('cleaner', 'caretaker')),
  add constraint profiles_cleaner_no_money check (not (role = 'staff' and staff_role = 'cleaner' and sees_finance));
alter table public.staff_invites
  add column staff_role text not null default 'caretaker' check (staff_role in ('cleaner', 'caretaker')),
  add constraint staff_invites_cleaner_no_money check (not (staff_role = 'cleaner' and sees_finance));

-- Staff who may know who lives where: everyone but a cleaner.
create function public.sees_tenants()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select public.is_staff()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and (p.role = 'owner' or p.staff_role <> 'cleaner'));
$$;
revoke all on function public.sees_tenants() from public, anon;
grant execute on function public.sees_tenants() to authenticated;

-- 1. What a cleaner can't see or touch. On top of the rules there are.
do $do$
declare t text;
begin
  foreach t in array array['tenants', 'tenancies', 'tenant_vehicles', 'guest_stays', 'services', 'service_jobs',
                           'monthly_fees', 'monthly_fee_rooms', 'payout_accounts', 'message_templates', 'quick_messages', 'handovers'] loop
    execute format('create policy not_for_cleaners on public.%I as restrictive for all to authenticated using ((select public.sees_tenants())) with check ((select public.sees_tenants()))', t);
  end loop;
end $do$;
create policy not_for_cleaners on public.rooms as restrictive for update to authenticated
  using ((select public.sees_tenants())) with check ((select public.sees_tenants()));

-- Functions that write for the person calling them skip those rules, so the
-- tables themselves say no as well.
create function private.no_cleaners()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active and p.role = 'staff' and p.staff_role = 'cleaner') then
    raise exception 'Akun Anda tidak bisa mengubah ini.';
  end if;
  return new;
end;
$$;
create trigger a_no_cleaners before insert or update on public.guest_stays for each row execute function private.no_cleaners();
create trigger a_no_cleaners before insert or update on public.service_jobs for each row execute function private.no_cleaners();

-- A cleaner still needs to know which rooms are lived in, just not by whom.
-- Empty for everyone else: they read the stays themselves.
create function public.cleaner_stays()
returns table (id uuid, room_id uuid, tenant_id uuid, status public.tenancy_status, occupant_type public.occupant_type, start_date date, end_date date, notice_given_on date)
language sql stable security definer set search_path = '' as $$
  select t.id, t.room_id, null::uuid, t.status, t.occupant_type, t.start_date, t.end_date, t.notice_given_on
    from public.tenancies t
   where t.property_id = (select public.current_property_id()) and t.status in ('active', 'booked')
     and (select public.is_staff()) and not (select public.sees_tenants());
$$;
revoke all on function public.cleaner_stays() from public, anon;
grant execute on function public.cleaner_stays() to authenticated;

create or replace view public.room_overview with (security_invoker = true) as
with stays as (
  select id, room_id, tenant_id, status, occupant_type, start_date, end_date, notice_given_on from public.tenancies where status in ('active', 'booked')
  union all
  select id, room_id, tenant_id, status, occupant_type, start_date, end_date, notice_given_on from public.cleaner_stays()
)
select r.id, r.code, r.floor, r.has_couple_bed, r.blocked_reason, r.notes,
       a.id as tenancy_id, a.occupant_type, tn.full_name as tenant_name, a.end_date, a.notice_given_on,
       b.start_date as next_booking_start,
       case
         when r.blocked_reason = 'family_use' then 'keluarga'
         when r.blocked_reason = 'maintenance' then 'perbaikan'
         when a.id is not null then 'terisi'
         when b.id is not null then 'dipesan'
         else 'kosong'
       end as status
  from public.rooms r
  left join stays a on a.room_id = r.id and a.status = 'active'
  left join public.tenants tn on tn.id = a.tenant_id
  left join lateral (
    select s.id, s.start_date from stays s where s.room_id = r.id and s.status = 'booked' order by s.start_date limit 1
  ) b on true;

-- 2. Staff keep to the details the app lets them change. Until now the
-- database also took a new rent, deposit or end date from them.
create function private.staff_keep_to()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_old jsonb; v_new jsonb;
begin
  if auth.uid() is null or public.is_owner() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    raise exception 'Hanya pemilik yang boleh menambah penghuni.';
  end if;
  v_old := to_jsonb(old) - tg_argv; v_new := to_jsonb(new) - tg_argv;
  -- Checking in a booking is staff work.
  if tg_table_name = 'tenancies' and v_old ->> 'status' = 'booked' and v_new ->> 'status' = 'active' then
    v_old := v_old - 'status'; v_new := v_new - 'status';
  end if;
  if v_old is distinct from v_new then
    raise exception 'Hanya pemilik yang boleh mengubah ini.';
  end if;
  return new;
end;
$$;
create trigger a_staff_keep_to before insert or update on public.tenancies for each row execute function private.staff_keep_to('husband_name', 'notes');
create trigger a_staff_keep_to before insert on public.tenants for each row execute function private.staff_keep_to();
create trigger a_staff_keep_to before update on public.rooms for each row execute function private.staff_keep_to('blocked_reason', 'has_couple_bed', 'notes');

-- 3. Choosing the kind of staff.
create function public.set_staff_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if p_role is null or p_role not in ('cleaner', 'caretaker') then
    raise exception 'Pilih peran staf.';
  end if;
  -- Money is something the owner turns on again after a change of role.
  update public.profiles set staff_role = p_role, sees_finance = sees_finance and p_role <> 'cleaner'
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;
revoke all on function public.set_staff_role(uuid, text) from public, anon;
grant execute on function public.set_staff_role(uuid, text) to authenticated;

create or replace function public.set_staff_finance(p_user_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if p_on and exists (select 1 from public.profiles where id = p_user_id and property_id = public.current_property_id() and staff_role = 'cleaner') then
    raise exception 'Petugas kebersihan tidak bisa melihat keuangan. Ubah perannya dulu.';
  end if;
  update public.profiles set sees_finance = coalesce(p_on, false)
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;

-- The invite carries the role. The app of today calls it without one.
create function public.set_invite_role(p_token text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() or p_role is null or p_role not in ('cleaner', 'caretaker') then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.staff_invites set staff_role = p_role, sees_finance = sees_finance and p_role <> 'cleaner'
   where token_hash = private.invite_hash(p_token) and property_id = public.current_property_id();
  if not found then
    raise exception 'Undangan ini sudah dipakai atau dibatalkan.';
  end if;
end;
$$;
revoke all on function public.set_invite_role(text, text) from public, anon;
grant execute on function public.set_invite_role(text, text) to authenticated;
create or replace function public.accept_staff_invite(p_token text, p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_full text := btrim(coalesce(p_full_name, ''));
  v_inv public.staff_invites;
  v_me public.profiles;
begin
  if v_user is null then
    raise exception 'Tidak diizinkan.';
  end if;
  if char_length(v_full) not between 2 and 60 then
    raise exception 'Isi nama Anda (2 sampai 60 huruf).';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 58));
  delete from public.staff_invites where token_hash = private.invite_hash(p_token) and expires_at > now() returning * into v_inv;
  if not found then
    raise exception 'Undangan ini sudah dipakai atau kedaluwarsa. Minta tautan baru ke pemilik kos.';
  end if;
  select * into v_me from public.profiles where id = v_user;
  if not found then
    insert into public.profiles (id, full_name, role, property_id, sees_finance, staff_role)
    values (v_user, v_full, 'staff', v_inv.property_id, v_inv.sees_finance, v_inv.staff_role);
  elsif not v_me.active and v_me.role = 'staff' and v_me.property_id = v_inv.property_id then
    update public.profiles set active = true, full_name = v_full, sees_finance = v_inv.sees_finance, staff_role = v_inv.staff_role where id = v_user;
  else
    raise exception 'Akun ini sudah terhubung ke sebuah kos. Pakai email lain.';
  end if;
end;
$$;
