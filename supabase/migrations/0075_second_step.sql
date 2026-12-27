-- 0075: signing in with a second step (a code from an authenticator app).
-- Whoever turned it on gets nothing with the password alone: the functions
-- every access rule is built on answer "no" until the code is given (the
-- session is then "aal2"). Accounts without it work as before.
-- Needs 0058, 0061.
create function private.second_step_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status::text = 'verified');
$$;
revoke all on function private.second_step_ok() from public, anon, authenticated;

create or replace function public.current_property_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.property_id from public.profiles p where p.id = (select auth.uid()) and p.active and (select private.second_step_ok());
$$;
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'owner') and (select private.second_step_ok());
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role in ('owner', 'staff')) and (select private.second_step_ok());
$$;
create or replace function public.sees_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
      and (p.role = 'owner' or (p.role = 'staff' and p.sees_finance))
  ) and (select private.second_step_ok());
$$;

-- For the app: is this person signed in, but still owing the code?
create function public.needs_code()
returns boolean language sql stable security definer set search_path = '' as $$
  select not private.second_step_ok();
$$;
revoke all on function public.needs_code() from public, anon;
grant execute on function public.needs_code() to authenticated;
