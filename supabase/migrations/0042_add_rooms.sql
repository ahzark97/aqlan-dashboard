-- Setup wizard, step 2: add rooms to a floor. Only ever ADDS rooms: existing
-- rooms are never renumbered or deleted (tenancies and invoices point at them).
-- New codes continue after the floor's highest number: floor 4 with no rooms
-- gets 4-1, 4-2 …; floor 2 that has 2-1..2-5 gets 2-6, 2-7 …
-- SECURITY INVOKER: the caller's RLS applies (rooms_insert = is_owner()),
-- and the explicit owner check gives a clear error message.

create or replace function public.add_rooms(p_floor int, p_count int)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_next int;
  i int;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa menambah kamar.' using errcode = '42501';
  end if;
  if p_floor is null or p_floor < 1 or p_floor > 9 then
    raise exception 'Lantai harus 1–9.' using errcode = '22023';
  end if;
  if p_count is null or p_count < 1 or p_count > 30 then
    raise exception 'Jumlah kamar 1–30 sekali tambah.' using errcode = '22023';
  end if;

  -- Serialize concurrent adds so two clicks can't pick the same numbers.
  perform pg_advisory_xact_lock(hashtext('add_rooms'));

  select coalesce(max(split_part(code, '-', 2)::int), 0) + 1
    into v_next
    from public.rooms
   where floor = p_floor;

  for i in 0 .. p_count - 1 loop
    insert into public.rooms (code, floor)
    values (p_floor || '-' || (v_next + i), p_floor);
  end loop;

  return p_count;
end;
$$;

revoke all on function public.add_rooms(int, int) from public, anon;
grant execute on function public.add_rooms(int, int) to authenticated;
