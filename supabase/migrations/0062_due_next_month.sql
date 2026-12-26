-- 0062: a monthly bill can fall due in the month after, e.g. December's
-- caretaker's pay on 2 January (owner's request 2026-12-26). The bill stays
-- in its own month; only its due date moves. Existing bills don't change.
-- Doesn't depend on 0058 or 0061: the due date is moved by a trigger, so
-- generate_monthly_bills() is left alone.

alter table public.recurring_bills add column due_next_month boolean not null default false;

create function public.expense_due_next_month()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.recurring_bills b
             where b.id = new.recurring_bill_id and b.due_next_month and b.interval_months = 1) then
    new.due_date := (new.due_date + interval '1 month')::date; -- due days stop at 28
  end if;
  return new;
end;
$$;
revoke execute on function public.expense_due_next_month() from public, anon, authenticated;
create trigger expenses_due_next_month
  before insert on public.expenses
  for each row when (new.recurring_bill_id is not null and new.due_date is not null)
  execute function public.expense_due_next_month();
