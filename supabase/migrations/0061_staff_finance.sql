-- 0061: the owner chooses, per staff member, who may see the money.
-- Off by default. On = may look at rent bills, payments, building costs and
-- reports; changing any of it stays with the owner. KTP photos, payment
-- proofs, settings and the subscription stay with the owner too.
-- Also: delete facility items without losing their repair costs, and at most
-- 3 staff on Pro (owner's decision 2026-12-26; Juragan has no limit).

alter table public.profiles add column sees_finance boolean not null default false;
alter table public.staff_invites add column sees_finance boolean not null default false;
grant select (sees_finance) on public.staff_invites to authenticated;

create or replace function public.sees_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (p.role = 'owner' or (p.role = 'staff' and p.sees_finance))
  );
$$;
revoke all on function public.sees_finance() from public, anon;
grant execute on function public.sees_finance() to authenticated;

-- 1. Reading. The own_kos_only policies (0058) still apply on top. ----------
drop policy invoices_select on public.invoices;
create policy invoices_select on public.invoices for select to authenticated using ((select public.sees_finance()));
drop policy payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated using ((select public.sees_finance()));
drop policy expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated using ((select public.sees_finance()));
drop policy recurring_bills_select on public.recurring_bills;
create policy recurring_bills_select on public.recurring_bills for select to authenticated using ((select public.sees_finance()));
drop policy room_rates_select on public.room_rates;
create policy room_rates_select on public.room_rates for select to authenticated using ((select public.sees_finance()));

-- 2. Plan limits: Free 10 rooms and no staff, Pro 3 staff. null = no limit.
create or replace function private.plan_limit(p_property uuid, p_what text)
returns int language sql stable security definer set search_path = '' as $$
  select case when s.comped then null
              when s.plan = 'free' then case p_what when 'rooms' then 10 else 0 end
              when s.plan = 'pro' and p_what = 'staff' then 3 end
  from public.subscriptions s where s.property_id = p_property;
$$;
revoke all on function private.plan_limit(uuid, text) from public, anon, authenticated;

-- 3. Invites and the switch -------------------------------------------------
drop function public.create_staff_invite(text);
create function public.create_staff_invite(p_name text, p_finance boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  v_max int;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 60 then
    raise exception 'Isi nama staf (2 sampai 60 huruf).';
  end if;
  perform 1 from public.subscriptions where property_id = v_kos for update;
  delete from public.staff_invites where property_id = v_kos and expires_at < now();
  v_max := private.plan_limit(v_kos, 'staff');
  if (select count(*) from public.profiles where property_id = v_kos and role = 'staff' and active)
     + (select count(*) from public.staff_invites where property_id = v_kos) >= v_max then
    if v_max > 0 then
      raise exception 'Paket Anda memuat paling banyak % staf, termasuk undangan yang belum dipakai. Hentikan akses atau batalkan undangan dulu.', v_max;
    end if;
    raise exception 'Paket Anda memuat paling banyak % staf. Naikkan paket di menu Langganan.', v_max;
  end if;
  insert into public.staff_invites (property_id, name, token_hash, sees_finance)
  values (v_kos, btrim(p_name), private.invite_hash(v_token), coalesce(p_finance, false));
  return v_token;
end;
$$;

-- A lost link: same person, same choice about the money, new link and 7 new
-- days. The old link stops working. Doesn't use up another place.
create function public.renew_staff_invite(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  update public.staff_invites set token_hash = private.invite_hash(v_token), expires_at = now() + interval '7 days'
   where id = p_id and property_id = public.current_property_id();
  if not found then
    raise exception 'Undangan ini sudah dipakai atau dibatalkan.';
  end if;
  return v_token;
end;
$$;

-- The invite page says whether this person will see the money.
create or replace function public.staff_invite_info(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', s.property_name, 'name', i.name, 'finance', i.sees_finance)
  from public.staff_invites i join public.property_settings s on s.property_id = i.property_id
  where i.token_hash = private.invite_hash(p_token) and i.expires_at > now();
$$;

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
    insert into public.profiles (id, full_name, role, property_id, sees_finance)
    values (v_user, v_full, 'staff', v_inv.property_id, v_inv.sees_finance);
  elsif not v_me.active and v_me.role = 'staff' and v_me.property_id = v_inv.property_id then
    update public.profiles set active = true, full_name = v_full, sees_finance = v_inv.sees_finance where id = v_user;
  else
    raise exception 'Akun ini sudah terhubung ke sebuah kos. Pakai email lain.';
  end if;
end;
$$;

create or replace function public.remove_staff(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.profiles set active = false, sees_finance = false
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;

-- Works after a plan ends too: hiding the money must always be possible.
create function public.set_staff_finance(p_user_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  update public.profiles set sees_finance = coalesce(p_on, false)
   where id = p_user_id and property_id = public.current_property_id() and role = 'staff' and active;
  if not found then
    raise exception 'Staf tidak ditemukan.';
  end if;
end;
$$;

-- 4. Delete facility items --------------------------------------------------
-- Their recorded costs become paid building costs on the same dates, so past
-- months in the reports keep the same totals.
create function public.delete_facility_items(p_ids uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  v_n int;
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  perform 1 from public.facility_items where id = any (p_ids) and property_id = v_kos for update;
  insert into public.expenses (property_id, category, description, period_month, amount, paid_on, notes, recorded_by)
  select v_kos, 'perawatan',
         left(ty.name || coalesce(' kamar ' || r.code, ''), 120),
         date_trunc('month', e.event_date)::date, e.cost, e.event_date, e.notes, auth.uid()
    from public.facility_events e
    join public.facility_items i on i.id = e.item_id
    join public.facility_types ty on ty.id = i.facility_type_id
    left join public.rooms r on r.id = i.room_id
   where i.id = any (p_ids) and i.property_id = v_kos and e.cost > 0;
  delete from public.facility_items where id = any (p_ids) and property_id = v_kos;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'Barang tidak ditemukan.';
  end if;
  return v_n;
end;
$$;

revoke all on function public.create_staff_invite(text, boolean), public.renew_staff_invite(uuid), public.accept_staff_invite(text, text), public.remove_staff(uuid),
  public.set_staff_finance(uuid, boolean), public.delete_facility_items(uuid[]) from public, anon;
grant execute on function public.create_staff_invite(text, boolean), public.renew_staff_invite(uuid), public.accept_staff_invite(text, text), public.remove_staff(uuid),
  public.set_staff_finance(uuid, boolean), public.delete_facility_items(uuid[]) to authenticated;
