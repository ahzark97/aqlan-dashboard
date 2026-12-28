-- 0084: operating costs may fall due on the 29th, 30th or 31st. In a shorter
-- month that is its last day (31 -> 28 February, 30 April). The setting keeps
-- the day the owner chose. Existing bills don't change. Needs 0062.
alter table public.recurring_bills drop constraint recurring_bills_due_day_check;
alter table public.recurring_bills add constraint recurring_bills_due_day_check check (due_day between 1 and 31);

-- A day in the month of p_month, never past its end.
create function public.day_in_month(p_month date, p_day integer)
returns date language sql immutable set search_path = '' as $$
  select least(date_trunc('month', p_month)::date + (p_day - 1), (date_trunc('month', p_month) + interval '1 month - 1 day')::date);
$$;
revoke all on function public.day_in_month(date, integer) from public, anon;
grant execute on function public.day_in_month(date, integer) to authenticated;

do $do$
declare
  v_def text;
  v_old text := 'then v_month + (b.due_day - 1) end';
begin
  select replace(pg_get_functiondef('public.generate_monthly_bills(date)'::regprocedure), E'\r', '') into v_def;
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'generate_monthly_bills: not the version expected';
  end if;
  execute replace(v_def, v_old, 'then public.day_in_month(v_month, b.due_day) end');
end;
$do$;

-- "The month after": counted from the chosen day, so 31 January (28 February
-- this month) still becomes 31 March.
create or replace function public.expense_due_next_month()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_day smallint;
begin
  select b.due_day into v_day from public.recurring_bills b
   where b.id = new.recurring_bill_id and b.due_next_month and b.interval_months = 1;
  if v_day is not null then
    new.due_date := public.day_in_month((new.due_date + interval '1 month')::date, v_day);
  end if;
  return new;
end;
$$;
