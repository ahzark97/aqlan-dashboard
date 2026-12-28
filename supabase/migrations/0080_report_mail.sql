-- 0080: an email at once when a tenant reports a problem with the room's QR
-- code. Needs 0070 and 0079.

alter table private.notices drop constraint notices_kind_check;
alter table private.notices add constraint notices_kind_check check (kind in ('ending7', 'ending1', 'paid', 'staff', 'contract', 'signup', 'let_in', 'report'));

create function private.notice_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.notices (property_id, kind, key) values (new.property_id, 'report', new.id::text) on conflict do nothing;
  return null;
end;
$$;
revoke all on function private.notice_report() from public, anon, authenticated;
create trigger tasks_notice_report after insert on public.tasks for each row when (new.source = 'report') execute function private.notice_report();

-- To the addresses of the daily email (family too), else to the owner.
do $do$
declare
  v_def text;
  r record;
begin
  select replace(pg_get_functiondef('public.notice_claim(text)'::regprocedure), E'\r', '') into v_def;
  for r in select * from (values
    ('when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then',
     'when n.kind = ''report'' then not ''reports'' = any (p.email_off)
             and (s.comped or (s.plan <> ''free'' and greatest(s.trial_until, s.paid_until) >= v_today))
             and exists (select 1 from public.tasks k where k.id::text = n.key and k.status <> ''done'')
           when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then'),
    ('''emails'', coalesce((', '''emails'', case when v_n.kind = ''report'' and cardinality(p.alert_emails) > 0 then to_jsonb(p.alert_emails) else coalesce(('),
    ('and u.email is not null), ''[]''::jsonb),', 'and u.email is not null), ''[]''::jsonb) end,'),
    ('''contract'', (select jsonb_build_object(', '''report'', (select jsonb_build_object(''room'', q.code, ''title'', k.title, ''kind'', k.kind, ''photo'', k.photo is not null)
                    from public.tasks k left join public.rooms q on q.id = k.room_id where v_n.kind = ''report'' and k.id::text = v_n.key), ''contract'', (select jsonb_build_object(')
  ) v (a, b) loop
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception 'notice_claim: expected one match for %', r.a;
    end if;
    v_def := replace(v_def, r.a, r.b);
  end loop;
  execute v_def;
end $do$;
