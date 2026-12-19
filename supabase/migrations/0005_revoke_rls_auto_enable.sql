-- Supabase can create public.rls_auto_enable() (an event-trigger function
-- that turns on RLS for every new table; it is added when that option is
-- ticked while creating a project). It only runs as a trigger, but the
-- security advisor flags it as callable through the API. Nobody needs to
-- call it directly, so remove that. Skipped when the function is absent.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
