-- 0093: what three more tips look at (docs/TIPS-SPEC.md): tasks, late fees and
-- digital contracts. Only tip_facts() changes; no data.
do $do$
declare
  v_def text := replace(pg_get_functiondef('public.tip_facts()'::regprocedure), E'\r', '');
  v_a text := '''wording'', exists (';
begin
  if (length(v_def) - length(replace(v_def, v_a, ''))) / length(v_a) <> 1 then
    raise exception 'tip_facts(): expected one match for %', v_a;
  end if;
  execute replace(v_def, v_a, replace($new$
    'tasks', exists (select 1 from public.tasks k where k.property_id = v_kos and k.source = 'own'),
    'late_fee', exists (select 1 from public.property_settings s where s.property_id = v_kos and s.late_fee_kind <> 'none'),
    -- tenants late now, or who paid a rent after its due date in the last 90 days
    'late_tenants', (select count(distinct i.tenancy_id) from public.invoices i where i.property_id = v_kos and i.kind = 'rent' and i.due_date > v_today - 90
               and ((i.status in ('unpaid', 'partial') and i.due_date < v_today)
                 or exists (select 1 from public.payments p where p.invoice_id = i.id and p.voided_at is null and p.paid_on > i.due_date))),
    'contracts', exists (select 1 from public.contracts c where c.property_id = v_kos),
    -- the room of someone added by hand this week
    'new_room', (select r.code from public.tenancies t join public.rooms r on r.id = t.room_id join public.tenants n on n.id = t.tenant_id
               where t.property_id = v_kos and t.status in ('active', 'booked') and t.previous_tenancy_id is null and n.import_id is null
                 and t.created_at > now() - interval '7 days' order by t.created_at desc, r.code limit 1),
    $new$, E'\r', '') || v_a);
end $do$;
