-- 0096: tasks have a kind of work, and the owner says once who does which
-- (docs/TASKS-SPEC.md). Finance tasks are for owner and admin only. Needs
-- 0094, not 0095. Additive: the app from before works on.
alter table public.tasks add column job text check (job in ('clean', 'money', 'home', 'repair'));
grant insert (job), update (job) on public.tasks to authenticated;

-- Who does which work. person null = everyone (chosen, not forgotten).
create table public.task_people (
  property_id uuid not null default public.current_property_id() references public.properties (id) on delete restrict,
  job         text not null check (job in ('clean', 'money', 'home', 'repair')),
  person      uuid references public.profiles (id) on delete set null,
  primary key (property_id, job)
);
create index task_people_person_idx on public.task_people (person);
alter table public.task_people enable row level security;
revoke all on public.task_people from anon, authenticated;
grant select on public.task_people to authenticated;
create policy task_people_read on public.task_people for select to authenticated using ((select public.is_staff()));
create policy own_kos_only on public.task_people as restrictive for all to authenticated
  using (property_id = (select public.current_property_id())) with check (property_id = (select public.current_property_id()));

-- The person for a kind of work, if they still work here. Finance never goes
-- to a cleaner or caretaker by itself, also not after a change of role.
create function private.job_person(p_kos uuid, p_job text)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.task_people w join public.profiles p on p.id = w.person and p.property_id = w.property_id and p.active
   where w.property_id = p_kos and w.job = p_job and (p_job <> 'money' or p.role = 'owner' or p.staff_role = 'admin');
$$;
revoke all on function private.job_person(uuid, text) from public, anon, authenticated;

create function public.job_people()
returns table (job text, person uuid) language sql stable security definer set search_path = '' as $$
  select w.job, private.job_person(w.property_id, w.job) from public.task_people w
   where public.is_staff() and w.property_id = public.current_property_id();
$$;

create function public.set_job_people(p_clean uuid, p_money uuid, p_home uuid, p_repair uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  r record;
begin
  if not public.is_owner() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.can_write() then
    raise exception 'Masa paket sudah habis. Perpanjang di menu Langganan.';
  end if;
  if not private.kos_has_pro(v_kos) then
    raise exception 'Pembagian tugas ada di paket Pro ke atas.';
  end if;
  for r in select * from (values ('clean', p_clean), ('money', p_money), ('home', p_home), ('repair', p_repair)) v (job, person) loop
    if r.person is not null and not exists (select 1 from public.profiles p where p.id = r.person and p.property_id = v_kos and p.active) then
      raise exception 'Orang ini tidak ada di tim kos ini.';
    end if;
    if r.job = 'money' and exists (select 1 from public.profiles p where p.id = r.person and p.role <> 'owner' and p.staff_role is distinct from 'admin') then
      raise exception 'Tugas keuangan hanya untuk pemilik atau admin.';
    end if;
    insert into public.task_people (property_id, job, person) values (v_kos, r.job, r.person)
    on conflict (property_id, job) do update set person = excluded.person;
  end loop;
end;
$$;
revoke all on function public.job_people(), public.set_job_people(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.job_people(), public.set_job_people(uuid, uuid, uuid, uuid) to authenticated;

-- A finance task is seen by owner and admin, by the person it was given to,
-- and by whoever wrote it.
drop policy tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated using (
  (select public.is_staff()) and (job is distinct from 'money' or (select public.manages()) or for_id = (select auth.uid()) or created_by = (select auth.uid())));

-- A tenant's report is repair work, straight to the person who does that.
create function private.report_job()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.job := 'repair';
  new.for_id := private.job_person(new.property_id, 'repair');
  return new;
end;
$$;
revoke all on function private.report_job() from public, anon, authenticated;
create trigger tasks_job_report before insert on public.tasks for each row when (new.source = 'report') execute function private.report_job();

do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.set_task(uuid,text,text,text)', E'if not found then\n    raise exception ''Tugas ini', E'if not found or (v_t.job = ''money'' and not public.manages() and v_t.for_id is distinct from auth.uid() and v_t.created_by is distinct from auth.uid()) then\n    raise exception ''Tugas ini'),
    ('public.set_task(uuid,text,text,text)', 'repeat, created_by, for_id)', 'repeat, created_by, for_id, job)'),
    ('public.set_task(uuid,text,text,text)', 'v_t.created_by, v_t.for_id);', 'v_t.created_by, v_t.for_id, v_t.job);'),
    ('public.remove_staff(uuid)', 'update public.tasks set for_id = null where', E'update public.task_people set person = null where person = p_user_id and property_id = public.current_property_id();\n  update public.tasks set for_id = null where'),
    ('public.tip_facts()', '''late_fee'', exists (', '''jobs'', exists (select 1 from public.task_people w where w.property_id = v_kos), ''late_fee'', exists (')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;
