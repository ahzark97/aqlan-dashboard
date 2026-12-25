-- Agent commission: at check-in it only shows up in Biaya gedung as unpaid.
-- The owner marks it paid once it is really paid, and only then does it count
-- as an expense, in the month of the check-in (period_month) even if paid later. Before this, 0021 recorded it as
-- already paid on the check-in day. Existing rows are left alone.
--
-- An edit instead of a rewrite, so it works before or after 0058 (which edits
-- the same function to read the right kos's settings).
do $do$
declare
  v_def text;
  c_old constant text := 'v_amt, v_on, v_on, new.id)';
begin
  select replace(pg_get_functiondef(p.oid), E'\r', '') into strict v_def
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'agent_commission_on_check_in';
  if (length(v_def) - length(replace(v_def, c_old, ''))) / length(c_old) <> 1 then
    raise exception 'agent_commission_on_check_in is not the expected version';
  end if;
  execute replace(v_def, c_old, 'v_amt, null, null, new.id)');
end $do$;
