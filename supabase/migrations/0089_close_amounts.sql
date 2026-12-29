-- 0089: rent, prices and the bank account only for who may see the money.
-- Goes in after the app that reads stays and kos_info (0088) is live: the
-- version before it would show staff empty pages.
--
-- Owners, admins and staff with "may see the money" keep reading the tables.

create policy money_only on public.tenancies as restrictive for all to authenticated
  using ((select public.sees_finance())) with check ((select public.sees_finance()));
create policy money_only on public.property_settings as restrictive for all to authenticated
  using ((select public.sees_finance())) with check ((select public.sees_finance()));
create policy money_only on public.payout_accounts as restrictive for all to authenticated
  using ((select public.sees_finance())) with check ((select public.sees_finance()));

-- The rooms list and the reminders: everyone the policies above turn away gets
-- the stays from here. A caretaker with the tenant, a cleaner without.
create or replace function public.cleaner_stays()
returns table (id uuid, room_id uuid, tenant_id uuid, status public.tenancy_status, occupant_type public.occupant_type, start_date date, end_date date, notice_given_on date)
language sql stable security definer set search_path = '' as $$
  select t.id, t.room_id, case when (select public.sees_tenants()) then t.tenant_id end, t.status, t.occupant_type, t.start_date, t.end_date, t.notice_given_on
    from public.tenancies t
   where t.property_id = (select public.current_property_id())
     and (t.status in ('active', 'booked') or (t.status = 'ended' and t.end_date > current_date - 7))
     and (select public.is_staff()) and not ((select public.sees_tenants()) and (select public.sees_finance()));
$$;
