-- 0053: each user's own dashboard shortcuts (spec §8). Kept out of profiles,
-- which users can't update (it holds their role). Each user reads and writes
-- only their own row. Null shortcuts = the built-in set.
create table if not exists public.user_preferences (
  user_id             uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  dashboard_shortcuts text[] check (dashboard_shortcuts is null or cardinality(dashboard_shortcuts) <= 6),
  updated_at          timestamptz not null default now()
);
alter table public.user_preferences enable row level security;
drop policy if exists user_preferences_own on public.user_preferences;
create policy user_preferences_own on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.user_preferences from anon;
grant select, insert, update, delete on public.user_preferences to authenticated;
