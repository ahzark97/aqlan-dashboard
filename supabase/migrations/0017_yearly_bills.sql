-- Owner request, 2026-12-21: some standing bills are paid once a year
-- (domain, payment gateway, Google Maps API, storage).
-- A yearly bill is created only in its due month; until the owner sets that
-- month it is not created at all (shown as "set the month" on Bill Bulanan).

alter table public.recurring_bills
  add column if not exists frequency text not null default 'monthly'
    check (frequency in ('monthly', 'yearly')),
  add column if not exists due_month smallint
    check (due_month between 1 and 12);

create or replace function public.generate_monthly_bills(p_month date default null)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_month date := date_trunc('month',
                    coalesce(p_month, (now() at time zone 'Asia/Jakarta')::date))::date;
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
    and (b.frequency = 'monthly'
         or b.due_month = extract(month from v_month)::smallint)
  on conflict (recurring_bill_id, period_month) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.generate_monthly_bills(date) from public, anon;
grant  execute on function public.generate_monthly_bills(date) to authenticated;

insert into public.recurring_bills (category, name, name_en, frequency) values
  ('layanan_online', 'Domain website',       'Website domain',     'yearly'),
  ('layanan_online', 'Payment gateway',      'Payment gateway',    'yearly'),
  ('layanan_online', 'Google Maps API',      'Google Maps API',    'yearly'),
  ('layanan_online', 'Penyimpanan (storage)', 'Storage',           'yearly')
on conflict (name) do nothing;
-- Amounts, due month and day are left empty: the owner fills them in.
