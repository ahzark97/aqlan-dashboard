-- 0094: a task for one person (docs/TASKS-SPEC.md). for_id null = for everyone,
-- as every task is today. Additive: the app from before works on.
alter table public.tasks add column for_id uuid references public.profiles (id) on delete set null;
create index tasks_for_idx on public.tasks (for_id) where for_id is not null;
grant insert (for_id), update (for_id) on public.tasks to authenticated;

-- Only someone who works in this kos now.
create function private.task_person()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = new.for_id and p.property_id = new.property_id and p.active) then
    raise exception 'Orang ini tidak ada di tim kos ini.';
  end if;
  return new;
end;
$$;
revoke all on function private.task_person() from public, anon, authenticated;
create trigger tasks_person before insert or update of for_id on public.tasks for each row when (new.for_id is not null) execute function private.task_person();

-- Names of the people on the team. Staff can't read each other's profiles, and
-- they get nothing here but the name. Who left stays in it, for finished tasks.
create function public.team_names()
returns table (id uuid, name text, active boolean) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.active from public.profiles p
   where public.is_staff() and p.property_id = public.current_property_id() order by p.role, p.full_name;
$$;
revoke all on function public.team_names() from public, anon;
grant execute on function public.team_names() to authenticated;

do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    -- the next one of a repeating task is for the same person
    ('public.set_task(uuid,text,text,text)', 'insert into public.tasks (property_id, room_id, title, note, due_on, repeat, created_by)', 'insert into public.tasks (property_id, room_id, title, note, due_on, repeat, created_by, for_id)'),
    ('public.set_task(uuid,text,text,text)', 'v_t.note, v_next, v_t.repeat, v_t.created_by);', 'v_t.note, v_next, v_t.repeat, v_t.created_by, v_t.for_id);'),
    -- someone who leaves hands their open tasks back to everyone
    ('public.remove_staff(uuid)', E'raise exception ''Staf tidak ditemukan.'';\n  end if;', E'raise exception ''Staf tidak ditemukan.'';\n  end if;\n  update public.tasks set for_id = null where for_id = p_user_id and status <> ''done'' and property_id = public.current_property_id();'),
    ('public.tip_facts()', '''late_fee'', exists (', '''given'', exists (select 1 from public.tasks k where k.property_id = v_kos and k.for_id is not null), ''late_fee'', exists (')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;
