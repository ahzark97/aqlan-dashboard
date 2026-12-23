-- 0052: owner's own WhatsApp wording and the daily email hour (spec §7).

-- 1. The hour (WIB) the daily email goes out. The Netlify job now runs every
--    hour; daily_alert_claim only claims the day at this hour.
alter table public.property_settings
  add column if not exists alert_hour smallint not null default 7 check (alert_hour between 0 and 23);

create or replace function public.daily_alert_claim(p_secret text, p_dry boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ok boolean;
  v_now timestamp := now() at time zone 'Asia/Jakarta';
  v_today date := v_now::date;
  v_claimed boolean := false;
  v_rows int;
begin
  select s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex') into v_ok
  from private.app_secrets s where s.name = 'alert';
  if v_ok is not true then
    raise exception 'Not allowed';
  end if;
  if not p_dry and extract(hour from v_now)::int
       <> coalesce((select alert_hour from public.property_settings limit 1), 7) then
    return jsonb_build_object('claimed', false, 'not_now', true);
  end if;
  if not p_dry then
    insert into public.alert_log(day) values (v_today) on conflict (day) do nothing;
    get diagnostics v_rows = row_count;
    v_claimed := v_rows = 1;
  end if;
  return public.alert_digest() || jsonb_build_object('claimed', v_claimed);
end;
$$;

-- 2. WhatsApp wording, one row per message the owner changed. A missing row
--    means the built-in wording. Fill-ins are checked in the app.
create table if not exists public.message_templates (
  key        text primary key check (key in ('pengingat', 'tamu', 'layanan', 'peringatan')),
  body       text not null check (char_length(btrim(body)) between 10 and 600),
  updated_at timestamptz not null default now()
);
alter table public.message_templates enable row level security;
drop policy if exists message_templates_select on public.message_templates;
create policy message_templates_select on public.message_templates for select to authenticated using (public.is_staff());
drop policy if exists message_templates_owner_write on public.message_templates;
create policy message_templates_owner_write on public.message_templates for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.message_templates from anon;
grant select, insert, update, delete on public.message_templates to authenticated;
