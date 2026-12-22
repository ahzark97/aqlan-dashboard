-- 0033: one optional question after someone joins the waitlist on the
-- landing page: "Berapa jumlah kamar kos Anda saat ini?". Only the answer
-- and the time are stored (no name or email), so the owner can see what
-- share of leads fit Basic, Pro or Juragan. Visitors can add, never read.
create table if not exists public.waitlist_survey (
  id         uuid primary key default gen_random_uuid(),
  room_band  text not null check (room_band in ('1-3', '4-15', '16-30', '30+', 'multi')),
  created_at timestamptz not null default now()
);
alter table public.waitlist_survey enable row level security;

drop policy if exists waitlist_survey_insert on public.waitlist_survey;
create policy waitlist_survey_insert on public.waitlist_survey
  for insert to anon, authenticated with check (true);

drop policy if exists waitlist_survey_owner_read on public.waitlist_survey;
create policy waitlist_survey_owner_read on public.waitlist_survey
  for select to authenticated using (public.is_owner());

revoke all on public.waitlist_survey from anon, authenticated;
grant insert on public.waitlist_survey to anon, authenticated;
grant select on public.waitlist_survey to authenticated;
