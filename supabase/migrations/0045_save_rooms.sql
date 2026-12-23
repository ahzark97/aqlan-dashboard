-- Setup wizard step 2 in one transaction: rename existing rooms and add new
-- ones. Renames go through a temporary code first, so swapping two codes
-- (3-1 <-> 3-2) doesn't trip the unique constraint. All or nothing.
-- p_renames: [{ "id": uuid, "code": text }]   p_new: [{ "floor": int, "code": text }]
-- SECURITY INVOKER: RLS still applies; the owner check gives a clear message.
create or replace function public.save_rooms(p_renames jsonb, p_new jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r jsonb;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah kamar.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_renames, '[]')) <> 'array' or jsonb_typeof(coalesce(p_new, '[]')) <> 'array' then
    raise exception 'Data kamar tidak valid.' using errcode = '22023';
  end if;

  -- 1) park renamed rooms on a temporary, unique code
  for r in select * from jsonb_array_elements(coalesce(p_renames, '[]')) loop
    update public.rooms set code = 'tmp' || substr(replace((r->>'id'), '-', ''), 1, 9)
     where id = (r->>'id')::uuid;
    if not found then raise exception 'Kamar tidak ditemukan.' using errcode = '22023'; end if;
  end loop;
  -- 2) give them their final codes (check constraint + unique apply here)
  for r in select * from jsonb_array_elements(coalesce(p_renames, '[]')) loop
    update public.rooms set code = r->>'code' where id = (r->>'id')::uuid;
  end loop;
  -- 3) add new rooms
  insert into public.rooms (code, floor)
  select x->>'code', (x->>'floor')::smallint from jsonb_array_elements(coalesce(p_new, '[]')) x;
end;
$$;

revoke all on function public.save_rooms(jsonb, jsonb) from public, anon;
grant execute on function public.save_rooms(jsonb, jsonb) to authenticated;
