-- 0076: former tenants' ID photos are deleted every day, also when no owner
-- opens the Dashboard. The rule is still doc_purge_schedule() (0023): 3 months
-- after the last move-out, never for a tenant with an active or booked stay.
-- Needs 0058.
--
-- Files can only be deleted through Supabase Storage, so the Edge Function
-- supabase/functions/doc-purge does the work and calls these functions. Only
-- its service_role may, and only with the alert password (ALERT_SECRET, 0013).
--
-- OFF until switched on; until then it only counts:
--   update private.doc_purge_switch set live = true;
-- and to stop it again: set live = false.

create table private.doc_purge_switch (
  only_row boolean primary key default true check (only_row),
  live     boolean not null default false
);
insert into private.doc_purge_switch default values;
alter table private.doc_purge_switch enable row level security;
revoke all on private.doc_purge_switch from public, anon, authenticated, service_role;

-- What is due today, in numbers only.
create function public.doc_purge_count(p_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  return (select jsonb_build_object(
            'live', (select w.live from private.doc_purge_switch w),
            'tenants', count(*), 'files', coalesce(sum(p.files), 0))
          from public.doc_purge_schedule() p
          where p.purge_on <= (now() at time zone 'Asia/Jakarta')::date);
end;
$$;

-- The next tenant whose photos are due, or null. One at a time, so someone
-- who came back a second ago is already off the list. p_skip: done this run.
create function public.doc_purge_next(p_secret text, p_skip uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  if not (select w.live from private.doc_purge_switch w) then
    return null;
  end if;
  return (
    select jsonb_build_object('tenant', p.tenant_id, 'paths',
             (select jsonb_agg(d.storage_path) from public.tenant_documents d where d.tenant_id = p.tenant_id))
    from public.doc_purge_schedule() p
    where p.purge_on <= (now() at time zone 'Asia/Jakarta')::date
      and p.tenant_id <> all (coalesce(p_skip, '{}'))
    order by p.purge_on, p.tenant_id
    limit 1);
end;
$$;

-- After the files: removes the records whose file is really gone (also ones
-- left by an interrupted run) and logs it for the Dashboard. Returns how many.
create function public.doc_purge_done(p_secret text, p_tenant uuid, p_paths text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_files integer;
  v_room  text;
  v_out   date;
begin
  perform private.check_alert_secret(p_secret);
  select p.room_code, p.moved_out into v_room, v_out
  from public.doc_purge_schedule() p where p.tenant_id = p_tenant;

  delete from public.tenant_documents d
  where d.tenant_id = p_tenant and d.storage_path = any (p_paths)
    and not exists (select 1 from storage.objects o where o.bucket_id = 'tenant-docs' and o.name = d.storage_path);
  get diagnostics v_files = row_count;

  if v_files > 0 then
    insert into public.doc_purge_log (tenant_id, tenant_name, room_code, moved_out, files, property_id)
    select tn.id, tn.full_name, v_room, v_out, v_files, tn.property_id
    from public.tenants tn where tn.id = p_tenant;
  end if;
  return v_files;
end;
$$;

revoke all on function public.doc_purge_count(text), public.doc_purge_next(text, uuid[]), public.doc_purge_done(text, uuid, text[])
  from public, anon, authenticated;
grant execute on function public.doc_purge_count(text), public.doc_purge_next(text, uuid[]), public.doc_purge_done(text, uuid, text[])
  to service_role;
