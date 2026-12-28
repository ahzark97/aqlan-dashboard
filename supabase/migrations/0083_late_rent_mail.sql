-- 0083: the morning email lists every bill past its due date. It left out what
-- was still inside the grace days of the late FEE (3 by default), so it said
-- "no late rent" while the Dashboard said late. The evening recap lists them
-- too, but doesn't go out for them alone. Stops if a function isn't the
-- version expected. Needs 0063, 0071, 0079.
do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.alert_digest(uuid)', 'i.property_id = s.property_id and i.needs_alert)',
     'i.property_id = s.property_id and i.status in (''unpaid'', ''partial'') and i.due_date < s.today)'),
    ('private.recap_digest(uuid,timestamptz)', '''arrivals'', coalesce((',
     '''late'', coalesce((
      select jsonb_agg(jsonb_build_object(''room'', i.room_code, ''tenant'', i.tenant_name, ''left'', i.remaining, ''days'', i.days_late) order by i.days_late desc, i.room_code)
      from public.invoice_overview i
      where i.property_id = s.property_id and i.status in (''unpaid'', ''partial'') and i.due_date < s.today), ''[]''::jsonb),
    ''arrivals'', coalesce((')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end;
$do$;
