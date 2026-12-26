-- 0064: the landing page's waitlist, saved so launch news can go to everyone
-- at once. Needs 0058 and 0063. Only the site's own server can add someone
-- (it knows the alert secret); only owners of Kozin's founding kos can read or
-- delete. To copy the list: Supabase → Table Editor → waitlist → Export.
create table public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (email = lower(email) and char_length(email) <= 120),
  name       text not null check (char_length(name) between 1 and 80),
  whatsapp   text check (whatsapp ~ '^62[0-9]{8,13}$'),
  kos        text check (char_length(kos) <= 80),
  room_band  text check (room_band in ('1-10', '11-30', '30+', 'multi')),
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;
grant select, delete on public.waitlist to authenticated;
create policy waitlist_kozin on public.waitlist for all to authenticated
  using ((select public.is_owner()) and exists (select 1 from public.properties p where p.founding and p.id = (select public.current_property_id())));

-- Joining twice keeps one row, with the newest details.
create function public.waitlist_join(p_secret text, p_email text, p_name text, p_whatsapp text default null, p_kos text default null, p_room_band text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  insert into public.waitlist as w (email, name, whatsapp, kos, room_band)
  values (lower(trim(p_email)), trim(p_name), nullif(p_whatsapp, ''), nullif(trim(p_kos), ''), nullif(p_room_band, ''))
  on conflict (email) do update set
    name = excluded.name,
    whatsapp = coalesce(excluded.whatsapp, w.whatsapp),
    kos = coalesce(excluded.kos, w.kos),
    room_band = coalesce(excluded.room_band, w.room_band);
end;
$$;
revoke all on function public.waitlist_join(text, text, text, text, text, text) from public;
grant execute on function public.waitlist_join(text, text, text, text, text, text) to anon, authenticated;
