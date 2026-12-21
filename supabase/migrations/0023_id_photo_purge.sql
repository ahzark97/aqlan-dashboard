-- ID photos (KTP, marriage book, KK) are deleted 3 months after a tenant
-- moves out. The deletion itself runs with an owner's login (only owners
-- may touch the private 'tenant-docs' bucket); the daily email and the
-- Dashboard warn a week ahead and report what was deleted.

-- Tenants who no longer live here (no active or booked stay) but still
-- have documents, with the day their photos are due to go.
create or replace function public.doc_purge_schedule()
returns table (tenant_id uuid, tenant_name text, room_code text, moved_out date, purge_on date, files int)
language sql stable security invoker set search_path = '' as $$
  with last_stay as (
    select distinct on (t.tenant_id) t.tenant_id, r.code, coalesce(t.end_date, t.start_date) as moved_out
    from public.tenancies t join public.rooms r on r.id = t.room_id
    order by t.tenant_id, coalesce(t.end_date, t.start_date) desc
  )
  select d.tenant_id, tn.full_name, l.code, l.moved_out,
         (l.moved_out + interval '3 months')::date, count(*)::int
  from public.tenant_documents d
  join public.tenants tn on tn.id = d.tenant_id
  join last_stay l on l.tenant_id = d.tenant_id
  where not exists (select 1 from public.tenancies t
                    where t.tenant_id = d.tenant_id and t.status in ('active', 'booked'))
  group by d.tenant_id, tn.full_name, l.code, l.moved_out;
$$;
revoke execute on function public.doc_purge_schedule() from public, anon;
grant execute on function public.doc_purge_schedule() to authenticated;

create table if not exists public.doc_purge_log (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid references public.tenants(id) on delete set null,
  tenant_name text not null,
  room_code   text,
  moved_out   date,
  files       int not null,
  purged_at   timestamptz not null default now(),
  purged_by   uuid references public.profiles(id) default auth.uid()
);
alter table public.doc_purge_log enable row level security;
drop policy if exists doc_purge_log_owner on public.doc_purge_log;
create policy doc_purge_log_owner on public.doc_purge_log
  for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
revoke all on public.doc_purge_log from anon;

-- Daily email: photos due within 7 days (or already due, waiting for an
-- owner to open Kozin).
create or replace function public.alert_digest()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with s as (
    select property_name, alert_emails, overdue_grace_days,
           (now() at time zone 'Asia/Jakarta')::date as today
    from public.property_settings limit 1
  )
  select jsonb_build_object(
    'kos', s.property_name,
    'emails', to_jsonb(coalesce(s.alert_emails, '{}')),
    'grace', s.overdue_grace_days,
    'today', s.today,
    'rent', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'room', i.room_code, 'tenant', i.tenant_name, 'kind', i.kind,
               'period_start', i.period_start, 'period_end', i.period_end,
               'description', i.description, 'remaining', i.remaining,
               'due_date', i.due_date, 'days_late', i.days_late)
             order by i.days_late desc, i.room_code)
      from public.invoice_overview i
      where i.needs_alert), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', e.description, 'amount', e.amount, 'due_date', e.due_date)
             order by e.due_date)
      from public.expenses e
      where e.paid_on is null and e.due_date < s.today), '[]'::jsonb),
    'docs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tenant', p.tenant_name, 'room', p.room_code, 'files', p.files, 'purge_on', p.purge_on)
             order by p.purge_on)
      from public.doc_purge_schedule() p
      where p.purge_on <= s.today + 7), '[]'::jsonb)
  )
  from s;
$$;
revoke execute on function public.alert_digest() from public, anon;
grant execute on function public.alert_digest() to authenticated;
