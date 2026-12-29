-- 0091: an owner closes their own account (docs/CLOSE-ACCOUNT-SPEC.md).
-- Asking only sets a date, 14 days ahead; until then one tap takes it back and
-- everything keeps working. After that the Edge Function close-account removes
-- the files and calls close_finish(), which removes every row and login.
--
-- OFF until switched on; until then nothing is deleted, only counted:
--   update private.close_switch set live = true;

create table private.closing (
  property_id uuid primary key references public.properties (id) on delete cascade,
  asked_by    uuid,
  asked_at    timestamptz not null default now(),
  delete_on   date not null,
  reason      text not null
);
create table private.close_switch (only_row boolean primary key default true check (only_row), live boolean not null default false);
insert into private.close_switch default values;
-- What stays: no names. Plan payments are kept for bookkeeping and tax.
create table private.closed_accounts (
  id        uuid primary key default gen_random_uuid(),
  closed_at timestamptz not null default now(),
  opened_on date,
  reason    text,
  units     int,
  orders    jsonb not null default '[]'
);
alter table private.closing enable row level security;
alter table private.close_switch enable row level security;
alter table private.closed_accounts enable row level security;
revoke all on private.closing, private.close_switch, private.closed_accounts from public, anon, authenticated, service_role;

create function private.may_close()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() or not public.sees_finance() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  return public.current_property_id();
end;
$$;
revoke all on function private.may_close() from public, anon, authenticated;

-- What the owner would lose, in numbers, and what stands in the way.
create function public.close_facts()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_kos uuid := private.may_close();
begin
  return (select jsonb_build_object(
    'name', p.property_name,
    'founding', (select x.founding from public.properties x where x.id = v_kos),
    'closing_on', (select c.delete_on from private.closing c where c.property_id = v_kos),
    'living', (select count(*) from public.tenancies t where t.property_id = v_kos and t.status in ('active', 'booked')),
    'tenants', (select count(*) from public.tenants t where t.property_id = v_kos),
    'deposits', (select coalesce(sum(t.deposit_amount), 0) from public.tenancies t where t.property_id = v_kos and t.status = 'active'),
    'unpaid', (select coalesce(sum(i.amount - coalesce((select sum(y.amount) from public.payments y where y.invoice_id = i.id and y.voided_at is null), 0)), 0)
                 from public.invoices i where i.property_id = v_kos and i.status in ('unpaid', 'partial') and i.due_date <= (now() at time zone 'Asia/Jakarta')::date),
    'payments', (select count(*) from public.payments y where y.property_id = v_kos and y.voided_at is null),
    'staff', (select count(*) from public.profiles f where f.property_id = v_kos and f.role = 'staff' and f.active),
    'owners', (select count(*) from public.profiles f where f.property_id = v_kos and f.role = 'owner' and f.active),
    'units', (select count(*) from public.rooms r where r.property_id = v_kos),
    'paid_until', case when s.plan <> 'free' and s.paid_until >= (now() at time zone 'Asia/Jakarta')::date then s.paid_until end,
    'paying', exists (select 1 from public.subscription_orders o where o.subscription_id = s.id and o.status = 'pending' and o.created_at > now() - interval '1 day'))
    from public.property_settings p join public.subscriptions s on s.property_id = p.property_id where p.property_id = v_kos);
end;
$$;

create function public.close_ask(p_name text, p_reason text)
returns date language plpgsql security definer set search_path = '' as $$
declare
  v_kos uuid := private.may_close();
  v_on date := (now() at time zone 'Asia/Jakarta')::date + 14;
  v_f jsonb := public.close_facts();
begin
  if (v_f ->> 'founding')::boolean then
    raise exception 'Akun utama Kozin tidak bisa dihapus dari sini.';
  end if;
  if (v_f ->> 'paying')::boolean then
    raise exception 'Masih ada pembayaran langganan yang diproses. Tunggu sampai selesai, lalu coba lagi.';
  end if;
  if lower(btrim(coalesce(p_name, ''))) <> lower(btrim(v_f ->> 'name')) then
    raise exception 'Nama kos belum sama.';
  end if;
  if p_reason is null or p_reason not in ('mahal', 'sulit', 'coba', 'tutup', 'pindah', 'privasi', 'lain') then
    raise exception 'Pilih alasannya.';
  end if;
  insert into private.closing (property_id, asked_by, delete_on, reason) values (v_kos, auth.uid(), v_on, p_reason) on conflict (property_id) do nothing;
  select c.delete_on into v_on from private.closing c where c.property_id = v_kos;
  insert into private.notices (property_id, kind, key) values (v_kos, 'closing', (select c.asked_at::text from private.closing c where c.property_id = v_kos)) on conflict do nothing;
  return v_on;
end;
$$;

create function public.close_cancel()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.closing where property_id = private.may_close();
end;
$$;
revoke all on function public.close_facts(), public.close_ask(text, text), public.close_cancel() from public, anon;
grant execute on function public.close_facts(), public.close_ask(text, text), public.close_cancel() to authenticated;

-- The nightly job ------------------------------------------------------------
create function private.close_due()
returns table (property_id uuid) language sql stable security definer set search_path = '' as $$
  select c.property_id from private.closing c join public.properties p on p.id = c.property_id
   where not p.founding and c.delete_on <= (now() at time zone 'Asia/Jakarta')::date;
$$;
create function public.close_count(p_secret text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  return jsonb_build_object('live', (select w.live from private.close_switch w), 'due', (select count(*) from private.close_due()));
end;
$$;
-- The next account that is due and up to 500 of its files. Each kos has its own folder.
create function public.close_next(p_secret text, p_skip uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_alert_secret(p_secret);
  if not (select w.live from private.close_switch w) then return null; end if;
  return (select jsonb_build_object('kos', d.property_id, 'files', coalesce((
            select jsonb_agg(jsonb_build_object('bucket', f.bucket_id, 'name', f.name))
              from (select o.bucket_id, o.name from storage.objects o where o.name like d.property_id::text || '/%' order by o.bucket_id, o.name limit 500) f), '[]'::jsonb))
            from private.close_due() d where d.property_id <> all (coalesce(p_skip, '{}')) order by d.property_id limit 1);
end;
$$;
-- Every row, then the logins. Refuses while a file is left, while it isn't
-- due, and when anything can't be removed: all or nothing.
create function public.close_finish(p_secret text, p_kos uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_users uuid[];
  v_left text[];
  v_again text[];
  t text;
begin
  perform private.check_alert_secret(p_secret);
  if not (select w.live from private.close_switch w) then return false; end if;
  perform 1 from private.closing c where c.property_id = p_kos for update;
  if not found or not exists (select 1 from private.close_due() d where d.property_id = p_kos) then return false; end if;
  if exists (select 1 from storage.objects o where o.name like p_kos::text || '/%') then return false; end if;

  insert into private.closed_accounts (opened_on, reason, units, orders)
  select p.created_at::date, c.reason, (select count(*) from public.rooms r where r.property_id = p_kos),
         coalesce((select jsonb_agg(jsonb_build_object('order_id', o.order_id, 'plan', o.plan, 'months', o.months, 'amount', o.amount, 'status', o.status, 'method', o.method_label, 'paid_at', o.paid_at))
                     from public.subscription_orders o join public.subscriptions s on s.id = o.subscription_id where s.property_id = p_kos and o.paid_at is not null and not o.sandbox), '[]'::jsonb)
    from private.closing c join public.properties p on p.id = c.property_id where c.property_id = p_kos;

  perform set_config('kozin.closing', 'on', true);
  select coalesce(array_agg(id), '{}') into v_users from public.profiles where property_id = p_kos;
  delete from public.subscription_orders o using public.subscriptions s where s.id = o.subscription_id and s.property_id = p_kos;
  -- Every table that belongs to a kos, also ones added later: a table waits for
  -- the next round while another still points at it.
  select array_agg(c.table_name::text order by c.table_name) into v_left
    from information_schema.columns c join information_schema.tables b on b.table_schema = c.table_schema and b.table_name = c.table_name and b.table_type = 'BASE TABLE'
   where c.table_schema = 'public' and c.column_name = 'property_id' and c.table_name <> 'profiles';
  while cardinality(v_left) > 0 loop
    v_again := '{}';
    foreach t in array v_left loop
      begin
        execute format('delete from public.%I where property_id = $1', t) using p_kos;
      exception when foreign_key_violation or restrict_violation then
        v_again := v_again || t;
      end;
    end loop;
    if cardinality(v_again) = cardinality(v_left) then
      raise exception 'close: % still in use', array_to_string(v_again, ', ');
    end if;
    v_left := v_again;
  end loop;
  delete from auth.users where id = any (v_users);  -- their profiles go along
  delete from public.properties where id = p_kos;
  perform set_config('kozin.closing', 'off', true);
  return true;
end;
$$;
revoke all on function private.close_due(), public.close_count(text), public.close_next(text, uuid[]), public.close_finish(text, uuid) from public, anon, authenticated;
grant execute on function public.close_count(text), public.close_next(text, uuid[]), public.close_finish(text, uuid) to service_role;

-- Emails: at once, and three days before.
alter table private.notices drop constraint notices_kind_check;
alter table private.notices add constraint notices_kind_check check (kind in ('ending7', 'ending1', 'paid', 'staff', 'contract', 'signup', 'let_in', 'report', 'closing', 'closing3'));

do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.expense_categories_keep_builtin()', 'if old.builtin is not null then', 'if old.builtin is not null and current_setting(''kozin.closing'', true) is distinct from ''on'' then'),
    ('public.my_plan()', '''waiting'', s.let_in_at is null,', '''waiting'', s.let_in_at is null, ''closing_on'', (select c.delete_on from private.closing c where c.property_id = s.property_id),'),
    ('public.notice_claim(text)', 'insert into private.notices (property_id, kind, key)
  select s.property_id, ''paid'', o.order_id', 'insert into private.notices (property_id, kind, key)
  select c.property_id, ''closing3'', c.asked_at::text from private.closing c where c.delete_on - v_today between 0 and 3
  on conflict do nothing;
  insert into private.notices (property_id, kind, key)
  select s.property_id, ''paid'', o.order_id'),
    ('public.notice_claim(text)', 'when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then true', 'when n.kind in (''paid'', ''contract'', ''signup'', ''let_in'') then true
           when n.kind in (''closing'', ''closing3'') then exists (select 1 from private.closing c where c.property_id = n.property_id and c.asked_at::text = n.key)'),
    ('public.notice_claim(text)', '''until'', greatest(s.trial_until, s.paid_until),', '''closing_on'', (select c.delete_on from private.closing c where c.property_id = v_n.property_id), ''until'', greatest(s.trial_until, s.paid_until),')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;
