-- 0074: paying during the free trial keeps the trial days that are left, as
-- the Langganan page says. Until now only paid days were carried over.
-- Needs 0058.
do $do$
declare
  v_def text;
  v_old text := 'greatest(coalesce(v_sub.paid_until, v_today) - v_today, 0)';
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'subscription_settle';
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'subscription_settle is not the expected version';
  end if;
  execute replace(v_def, v_old, 'greatest(coalesce(greatest(v_sub.paid_until, v_sub.trial_until), v_today) - v_today, 0)');
end $do$;
