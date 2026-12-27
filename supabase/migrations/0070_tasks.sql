-- 0070: Tugas (docs/TASKS-SPEC.md): tasks from the owner or staff, and
-- reports tenants send from their room's QR code. Needs 0058 and 0066.

alter table public.property_settings add column reports_on boolean not null default false;

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  room_id     uuid references public.rooms (id) on delete cascade,
  source      text not null default 'own' check (source in ('own', 'report')),
  kind        text check (kind in ('air', 'listrik', 'ac', 'internet', 'lainnya')),  -- reports only
  title       text not null check (char_length(btrim(title)) between 2 and 80),
  note        text check (char_length(note) <= 500),
  photo       text check (photo ~ '^/9j/[A-Za-z0-9+/]+=*$' and char_length(photo) <= 700000),       -- JPEG, base64
  due_on      date,
  repeat      text check (repeat in ('week', 'month', 'quarter', 'half', 'year')),
  status      text not null default 'open' check (status in ('open', 'doing', 'done')),
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  done_by     uuid references public.profiles (id) on delete set null,
  done_at     timestamptz,
  done_note   text check (char_length(done_note) <= 300),
  done_photo  text check (done_photo ~ '^/9j/[A-Za-z0-9+/]+=*$' and char_length(done_photo) <= 700000),
  check ((status = 'done') = (done_at is not null)),
  check ((source = 'report') = (kind is not null)),
  check (repeat is null or (due_on is not null and source = 'own'))
);
create index tasks_property_idx on public.tasks (property_id, status);
create index tasks_room_idx on public.tasks (room_id);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_done_by_idx on public.tasks (done_by);

-- The secret in a room's QR code. Kept readable for the owner, who prints it.
create table public.report_links (
  room_id     uuid primary key references public.rooms (id) on delete cascade,
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  code        text not null unique default replace(gen_random_uuid()::text, '-', '') check (code ~ '^[0-9a-f]{32}$')
);
create index report_links_property_idx on public.report_links (property_id);

do $do$
declare t text;
begin
  foreach t in array array['tasks', 'report_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('create policy own_kos_only on public.%I as restrictive for all to authenticated using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()))', t);
    execute format('create policy plan_active_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_write()))', t);
    execute format('create policy plan_active_update on public.%I as restrictive for update to authenticated using (true) with check ((select public.can_write()))', t);
    execute format('create policy plan_active_delete on public.%I as restrictive for delete to authenticated using ((select public.can_write()))', t);
  end loop;
end $do$;
-- Everyone in the kos sees and adds tasks. Changing status goes through
-- set_task; only the owner rewrites or deletes one.
grant select, delete on public.tasks to authenticated;
grant insert (room_id, title, note, due_on, repeat) on public.tasks to authenticated;
grant update (room_id, title, note, due_on, repeat) on public.tasks to authenticated;
create policy tasks_read on public.tasks for select to authenticated using ((select public.is_staff()));
create policy tasks_add on public.tasks for insert to authenticated with check ((select public.is_staff()) and source = 'own');
create policy tasks_edit on public.tasks for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy tasks_delete on public.tasks for delete to authenticated using ((select public.is_owner()));
grant select on public.report_links to authenticated;
create policy report_links_owner on public.report_links for select to authenticated using ((select public.is_owner()));
create trigger zz_same_kos before insert or update on public.tasks for each row execute function private.same_kos_only('room_id', 'rooms');
create trigger zz_same_kos before insert or update on public.report_links for each row execute function private.same_kos_only('room_id', 'rooms');

-- Start, finish or reopen a task. Finishing a repeating one makes the next,
-- counted from its date, but never in the past.
create function public.set_task(p_id uuid, p_status text, p_note text default null, p_photo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_t     public.tasks;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_step  interval;
  v_next  date;
begin
  if not public.is_staff() or p_status not in ('open', 'doing', 'done') then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  select * into v_t from public.tasks where id = p_id and property_id = public.current_property_id() for update;
  if not found then
    raise exception 'Tugas ini sudah tidak ada. Muat ulang halaman.';
  end if;
  if v_t.status = p_status then
    return;
  end if;
  update public.tasks
     set status = p_status,
         done_at = case when p_status = 'done' then now() end,
         done_by = case when p_status = 'done' then auth.uid() end,
         done_note = case when p_status = 'done' then nullif(btrim(p_note), '') end,
         done_photo = case when p_status = 'done' then p_photo end
   where id = p_id;
  if p_status = 'done' and v_t.repeat is not null then
    v_step := case v_t.repeat when 'week' then interval '7 days' when 'month' then interval '1 month' when 'quarter' then interval '3 months'
                              when 'half' then interval '6 months' else interval '1 year' end;
    for n in 1..600 loop
      v_next := (v_t.due_on + v_step * n)::date;
      exit when v_next > v_today;
    end loop;
    insert into public.tasks (property_id, room_id, title, note, due_on, repeat, created_by)
    values (v_t.property_id, v_t.room_id, v_t.title, v_t.note, v_next, v_t.repeat, v_t.created_by);
    -- The finished one no longer repeats, so reopening it can't make two.
    update public.tasks set repeat = null where id = p_id;
  end if;
  update public.tasks set photo = null, done_photo = null
   where property_id = v_t.property_id and done_at < now() - interval '90 days' and (photo is not null or done_photo is not null);
end;
$$;
revoke all on function public.set_task(uuid, text, text, text) from public, anon;
grant execute on function public.set_task(uuid, text, text, text) to authenticated;

-- Owner: switch reports on or off. On makes a link for every room without one.
create function public.set_reports(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() or p_on is null then
    raise exception 'Tidak diizinkan.';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if p_on and not private.kos_has_pro(public.current_property_id()) then
    raise exception 'Laporan penghuni ada di paket Pro ke atas.';
  end if;
  update public.property_settings set reports_on = p_on where property_id = public.current_property_id();
  if p_on then
    insert into public.report_links (room_id, property_id)
    select r.id, r.property_id from public.rooms r where r.property_id = public.current_property_id()
    on conflict do nothing;
  end if;
end;
$$;
-- A new link for one room (made if it has none); the old QR stops working.
create function public.new_report_link(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() or not public.can_write() then
    raise exception 'Tidak diizinkan.';
  end if;
  insert into public.report_links (room_id, property_id)
  select r.id, r.property_id from public.rooms r where r.id = p_room_id and r.property_id = public.current_property_id()
  on conflict (room_id) do update set code = replace(gen_random_uuid()::text, '-', '');
  if not found then
    raise exception 'Kamar tidak ditemukan.';
  end if;
end;
$$;
revoke all on function public.set_reports(boolean), public.new_report_link(uuid) from public, anon;
grant execute on function public.set_reports(boolean), public.new_report_link(uuid) to authenticated;

-- What a scanned code may do. Empty for a wrong code, or while the owner has
-- reports off, the plan doesn't hold them, or nobody lives in the room.
create function private.report_room(p_code text)
returns table (room_id uuid, property_id uuid, code text, kos text, since date) language sql stable security definer set search_path = '' as $$
  select r.id, r.property_id, r.code, s.property_name, t.start_date
    from public.report_links l
    join public.rooms r on r.id = l.room_id
    join public.property_settings s on s.property_id = l.property_id and s.reports_on
    join public.tenancies t on t.room_id = r.id and t.status = 'active'
   where l.code = p_code and private.kos_has_pro(l.property_id);
$$;
revoke all on function private.report_room(text) from public, anon, authenticated;

create function public.report_open(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('kos', x.kos, 'room', x.code, 'reports', coalesce((
           select jsonb_agg(jsonb_build_object('kind', k.kind, 'title', k.title, 'status', k.status, 'at', k.created_at, 'done_at', k.done_at) order by k.created_at desc)
             from public.tasks k
            where k.room_id = x.room_id and k.source = 'report'
              and k.created_at >= x.since::timestamp at time zone 'Asia/Jakarta'
              and (k.done_at is null or k.done_at > now() - interval '30 days')), '[]'::jsonb))
    from private.report_room(p_code) x;
$$;
create function public.report_send(p_code text, p_kind text, p_title text, p_photo text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  x record;
begin
  select * into x from private.report_room(p_code);
  if not found then
    raise exception 'Tautan ini tidak berlaku.';
  end if;
  if p_kind is null or p_kind not in ('air', 'listrik', 'ac', 'internet', 'lainnya') then
    raise exception 'Pilih jenis masalahnya.';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 5 and 80 then
    raise exception 'Tulis masalahnya, 5 sampai 80 huruf.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('lapor:' || x.room_id::text, 0));
  if (select count(*) from public.tasks k where k.room_id = x.room_id and k.source = 'report' and k.status <> 'done') >= 5
     or (select count(*) from public.tasks k where k.room_id = x.room_id and k.source = 'report' and k.created_at > now() - interval '1 day') >= 10 then
    raise exception 'Laporan kamar ini sudah banyak. Tunggu yang ada selesai, atau hubungi penjaga.';
  end if;
  insert into public.tasks (property_id, room_id, source, kind, title, photo, created_by)
  values (x.property_id, x.room_id, 'report', p_kind, btrim(p_title), p_photo, null);
end;
$$;
revoke all on function public.report_open(text), public.report_send(text, text, text, text) from public;
grant execute on function public.report_open(text), public.report_send(text, text, text, text) to anon, authenticated;
