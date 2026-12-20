-- Slice 9: daily email of late rent and late building bills.
--
-- The scheduled job has no signed-in user. Instead of giving the app the
-- Supabase secret key, it calls daily_alert_claim() with a long random
-- password (ALERT_SECRET, kept in the server environment). Only a SHA-256
-- hash of it is stored, in a schema the API doesn't expose. The function
-- returns the alert data and nothing else.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_secrets (
  name text primary key,
  sha256_hex text not null
);
revoke all on private.app_secrets from public, anon, authenticated;

-- One row per day an alert went out (or was claimed), so it never goes twice.
create table if not exists public.alert_log (
  day date primary key,
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  recipients smallint,
  items smallint,
  error text
);
alter table public.alert_log enable row level security;
drop policy if exists alert_log_owner_read on public.alert_log;
create policy alert_log_owner_read on public.alert_log
  for select to authenticated using ((select public.is_owner()));
revoke all on public.alert_log from anon;
revoke insert, update, delete on public.alert_log from authenticated;

-- What the email lists. Security invoker: a signed-in staff member sees the
-- same through RLS (used by the owner's "send a test" button).
create or replace function public.alert_digest()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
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
      where e.paid_on is null and e.due_date < s.today), '[]'::jsonb)
  )
  from s;
$$;
revoke execute on function public.alert_digest() from public, anon;
grant execute on function public.alert_digest() to authenticated;

-- Called by the scheduled job. Checks the password, claims today (unless
-- p_dry), and returns the digest plus whether this call won the claim.
create or replace function public.daily_alert_claim(p_secret text, p_dry boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_claimed boolean := false;
  v_rows int;
begin
  select s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')
    into v_ok
    from private.app_secrets s where s.name = 'alert';
  if v_ok is not true then
    raise exception 'Not allowed';
  end if;

  if not p_dry then
    insert into public.alert_log(day) values (v_today) on conflict (day) do nothing;
    get diagnostics v_rows = row_count;
    v_claimed := v_rows = 1;
  end if;

  return public.alert_digest() || jsonb_build_object('claimed', v_claimed);
end;
$$;
revoke execute on function public.daily_alert_claim(text, boolean) from public;
grant execute on function public.daily_alert_claim(text, boolean) to anon, authenticated;

-- After sending: record the result. A failed send releases the day so a
-- retry the same day can try again.
create or replace function public.daily_alert_done(p_secret text, p_recipients int, p_items int, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')
    into v_ok
    from private.app_secrets s where s.name = 'alert';
  if v_ok is not true then
    raise exception 'Not allowed';
  end if;
  if p_error is not null then
    delete from public.alert_log where day = v_today and sent_at is null;
  else
    update public.alert_log
       set sent_at = now(), recipients = p_recipients, items = p_items, error = null
     where day = v_today;
  end if;
end;
$$;
revoke execute on function public.daily_alert_done(text, int, int, text) from public;
grant execute on function public.daily_alert_done(text, int, int, text) to anon, authenticated;

-- The password hash is set outside this file (never committed):
--   insert into private.app_secrets(name, sha256_hex) values ('alert', '<sha256 hex of ALERT_SECRET>')
--   on conflict (name) do update set sha256_hex = excluded.sha256_hex;
