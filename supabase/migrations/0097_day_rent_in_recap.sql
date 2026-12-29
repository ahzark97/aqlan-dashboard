-- 0097: the evening recap also lists rooms rented by the day (0095), under its
-- own name: the email from before ignores it. Not the ones whose money went
-- back. Stops if the function isn't the version expected. Needs 0083, 0095.
do $do$
declare
  v_def text := replace(pg_get_functiondef('private.recap_digest(uuid,timestamptz)'::regprocedure), E'\r', '');
  v_a   text := '''arrivals'', coalesce((';
begin
  if (length(v_def) - length(replace(v_def, v_a, ''))) / length(v_a) <> 1 then
    raise exception 'recap_digest(): expected one match';
  end if;
  execute replace(v_def, v_a, '''day_rents'', coalesce((
      select jsonb_agg(jsonb_build_object(''room'', r.code, ''tenant'', d.guest_name, ''days'', d.days, ''start'', d.start_date, ''amount'', d.amount, ''method'', d.method) order by d.created_at)
      from public.day_rents d join public.rooms r on r.id = d.room_id
      where d.property_id = s.property_id and d.created_at > p_since and d.paid_on >= s.today - 7 and (d.cancelled_on is null or d.kept)), ''[]''::jsonb),
    ' || v_a);
end $do$;
