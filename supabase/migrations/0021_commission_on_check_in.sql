-- Commission per tenant on the check-in day (owner's rule: every tenant,
-- 500rb to Ahza, from the day they check in; paid or not). A room move is the
-- same tenant, so it doesn't count again. Replaces the rule in 0019 that
-- waited for the first month's payment.
drop trigger if exists invoices_agent_commission on public.invoices;
drop function if exists public.agent_commission();

create or replace function public.agent_commission_on_check_in()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_amt   bigint;
  v_name  text;
  v_room  text;
  v_on    date;
begin
  if new.status <> 'active' or new.previous_tenancy_id is not null then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status = 'active' then
    return null;
  end if;
  select agent_commission_amount, agent_name into v_amt, v_name from public.property_settings limit 1;
  if coalesce(v_amt, 0) <= 0 then
    return null;
  end if;
  select code into v_room from public.rooms where id = new.room_id;
  v_on := least(new.start_date, v_today);

  insert into public.expenses (category, description, period_month, amount, due_date, paid_on, commission_tenancy_id)
  values ('komisi',
          'Komisi agen' || coalesce(' ' || nullif(btrim(v_name), ''), '') || ': penghuni kamar ' || v_room,
          date_trunc('month', v_on)::date, v_amt, v_on, v_on, new.id)
  on conflict do nothing;
  return null;
end;
$$;

drop trigger if exists tenancies_agent_commission on public.tenancies;
create trigger tenancies_agent_commission
  after insert or update of status on public.tenancies
  for each row execute function public.agent_commission_on_check_in();

revoke execute on function public.agent_commission_on_check_in() from public, anon, authenticated;

-- Tenants already living here: one commission each, dated their check-in day.
insert into public.expenses (category, description, period_month, amount, due_date, paid_on, commission_tenancy_id)
select 'komisi', 'Komisi agen Ahza: penghuni kamar ' || r.code,
       date_trunc('month', t.start_date)::date, 500000, t.start_date, t.start_date, t.id
from public.tenancies t
join public.rooms r on r.id = t.room_id
where t.previous_tenancy_id is null
  and t.status in ('active', 'ended')
  and t.start_date <= (now() at time zone 'Asia/Jakarta')::date
  and not exists (
    select 1 from public.expenses e
    where e.category = 'komisi'
      and e.commission_tenancy_id in (
        with recursive chain as (
          select t2.id from public.tenancies t2 where t2.id = t.id
          union all
          select t3.id from public.tenancies t3 join chain c on t3.previous_tenancy_id = c.id
        ) select id from chain))
on conflict do nothing;
