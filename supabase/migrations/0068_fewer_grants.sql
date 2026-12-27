-- 0068: take away rights nobody uses. Row security already keeps visitors out
-- of every row; this is a second lock. TRUNCATE is the one that skips row
-- security, though the site's API has no way to call it.
do $do$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'v', 'p') loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t.relname);
    if t.relname <> 'waitlist_survey' then  -- visitors may answer the survey
      execute format('revoke all on public.%I from anon', t.relname);
    end if;
  end loop;
end $do$;
