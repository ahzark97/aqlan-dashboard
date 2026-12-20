-- Fasilitas & Inventaris guards (Slice 7).
--  * An item's condition, purchase date/cost and last check change only
--    through a facility_events row, so every change is in the history.
--  * Events can't be in the future; a check must say the condition found.
--  * check_items(): record "checked, condition unchanged" for many items.

create or replace function public.guard_facility_event()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.event_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal tidak boleh di masa depan.';
  end if;
  if new.event_type = 'pemeriksaan' and new.condition_after is null then
    raise exception 'Pilih kondisi barang saat dicek.';
  end if;
  new.recorded_by := auth.uid();
  return new;
end;
$$;
revoke execute on function public.guard_facility_event() from public, anon, authenticated;

drop trigger if exists facility_events_guard on public.facility_events;
create trigger facility_events_guard
  before insert on public.facility_events
  for each row execute function public.guard_facility_event();

-- Direct edits may change notes and location only; the tracked fields are
-- written by apply_facility_event (which runs one trigger level deeper).
create or replace function public.guard_facility_item()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if pg_trigger_depth() <= 1 and (
       new.condition is distinct from old.condition
    or new.purchased_on is distinct from old.purchased_on
    or new.purchase_cost is distinct from old.purchase_cost
    or new.last_checked_on is distinct from old.last_checked_on
    or new.facility_type_id is distinct from old.facility_type_id
    or new.room_id is distinct from old.room_id) then
    raise exception 'Ubah kondisi barang lewat pemeriksaan atau perbaikan, supaya tercatat di riwayat.';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_facility_item() from public, anon, authenticated;

drop trigger if exists facility_items_guard on public.facility_items;
create trigger facility_items_guard
  before update on public.facility_items
  for each row execute function public.guard_facility_item();

-- "Sudah dicek": a check event for each item, keeping its condition.
create or replace function public.check_items(p_item_ids uuid[])
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;
  insert into public.facility_events (item_id, event_type, condition_after)
  select i.id, 'pemeriksaan', i.condition
  from public.facility_items i
  where i.id = any (p_item_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.check_items(uuid[]) from public, anon;
grant  execute on function public.check_items(uuid[]) to authenticated;
