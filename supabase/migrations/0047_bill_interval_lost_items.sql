-- 0047 (docs/CUSTOMIZE-SPEC.md §4, §5)
-- 1. Standing bills repeat every 1–12 months, not only monthly or yearly.
--    interval_months is the rule; due_month is one month it falls due (the
--    others follow every interval_months). frequency stays for old readers:
--    'monthly' when interval is 1, otherwise 'yearly' ("needs a month").
-- 2. A facility item can be "hilang" (missing).

alter table public.recurring_bills
  add column if not exists interval_months smallint not null default 1
    check (interval_months between 1 and 12);
update public.recurring_bills set interval_months = 12 where frequency = 'yearly' and interval_months = 1;

create or replace function public.recurring_bills_sync_frequency()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.frequency := case when new.interval_months = 1 then 'monthly' else 'yearly' end;
  if new.interval_months = 1 then new.due_month := null; end if;
  return new;
end;
$$;
drop trigger if exists recurring_bills_sync_frequency on public.recurring_bills;
create trigger recurring_bills_sync_frequency
  before insert or update of interval_months, frequency, due_month on public.recurring_bills
  for each row execute function public.recurring_bills_sync_frequency();

create or replace function public.generate_monthly_bills(p_month date default null)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_month date := date_trunc('month',
                    coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date))::date;
  v_m smallint := extract(month from date_trunc('month', coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date)))::smallint;
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Not allowed';
  end if;

  insert into public.expenses
    (recurring_bill_id, category, description, period_month, amount, due_date)
  select b.id, b.category, b.name, v_month, b.default_amount,
         case when b.due_day is not null then v_month + (b.due_day - 1) end
  from public.recurring_bills b
  where b.is_active
    and (b.interval_months = 1
         or (b.due_month is not null
             and mod(v_m - b.due_month + 12, b.interval_months) = 0))
  on conflict (recurring_bill_id, period_month) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.generate_monthly_bills(date) from public, anon;
grant  execute on function public.generate_monthly_bills(date) to authenticated;

alter type public.item_condition add value if not exists 'hilang';
