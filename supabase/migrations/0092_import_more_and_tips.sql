-- 0092: past tenants, costs and facilities can be imported too
-- (docs/IMPORT-SPEC.md); features introduce themselves (docs/TIPS-SPEC.md);
-- and Kozin's owner decides whether accounts can be deleted
-- (docs/CLOSE-ACCOUNT-SPEC.md). Additive: the app from before works on.

-- 1. More kinds of import ----------------------------------------------------
alter table public.imports
  add column kind text not null default 'tenants' check (kind in ('tenants', 'past', 'costs', 'items')),
  add column items int not null default 0;  -- rows, for the kinds other than tenants
alter table public.expenses add column import_id uuid references public.imports (id) on delete set null;
alter table public.expense_categories add column import_id uuid references public.imports (id) on delete set null;
alter table public.facility_items add column import_id uuid references public.imports (id) on delete set null;
alter table public.facility_types add column import_id uuid references public.imports (id) on delete set null;
create index expenses_import_idx on public.expenses (import_id) where import_id is not null;
create index facility_items_import_idx on public.facility_items (import_id) where import_id is not null;
create trigger zz_same_kos_import before insert or update on public.expenses for each row execute function private.same_kos_only('import_id', 'imports');
create trigger zz_same_kos_import before insert or update on public.expense_categories for each row execute function private.same_kos_only('import_id', 'imports');
create trigger zz_same_kos_import before insert or update on public.facility_items for each row execute function private.same_kos_only('import_id', 'imports');
create trigger zz_same_kos_import before insert or update on public.facility_types for each row execute function private.same_kos_only('import_id', 'imports');

-- A stay that ended long ago gets no bills, and today's rule about couples
-- doesn't apply to it. "kozin.past" is only on inside import_more().
do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.create_initial_invoices()', E'begin\n  insert into public.invoices', E'begin\n  if current_setting(''kozin.past'', true) = ''on'' then return null; end if;\n  insert into public.invoices'),
    ('public.couples_allowed_check()', 'if new.occupant_type = ''married_couple''', 'if current_setting(''kozin.past'', true) is distinct from ''on'' and new.occupant_type = ''married_couple''')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;

-- past:  [{line, name, whatsapp, room, start, end, rent, husband, gender, occupation}]
-- costs: [{line, date, name, amount, category, notes}]   category: the name of a kind
-- items: [{line, item, item_en, room | place, quantity, condition, bought, price, notes}]
-- All rows or none, with the owner's own rights.
create function public.import_more(p_kind text, p_file text, p_rows jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_import uuid;
  v_room uuid;
  v_id uuid;
  r jsonb;
begin
  if not public.is_owner() or not public.sees_finance() then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if not public.is_let_in() then
    raise exception 'Akses belum dibuka.' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('past', 'costs', 'items') then
    raise exception 'Jenis impor tidak dikenal.';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then
    raise exception 'Paling banyak 1.000 baris sekali impor.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('impor:' || public.current_property_id()::text, 0));
  insert into public.imports (file_name, kind, items) values (left(coalesce(p_file, ''), 120), p_kind, jsonb_array_length(p_rows)) returning id into v_import;

  perform set_config('kozin.import', 'on', true);
  perform set_config('kozin.past', case when p_kind = 'past' then 'on' else 'off' end, true);
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      v_room := null;
      if r ->> 'room' is not null then
        select id into v_room from public.rooms where lower(code) = lower(r ->> 'room');
        if not found then raise exception 'Kamar tidak ditemukan.'; end if;
      end if;

      if p_kind = 'past' then
        if v_room is null then raise exception 'Kamar tidak ditemukan.'; end if;
        if (r ->> 'end')::date > v_today then raise exception 'Tanggal keluar harus sudah lewat.'; end if;
        if exists (select 1 from public.tenancies t where t.room_id = v_room and t.status <> 'cancelled'
                    and t.start_date < (r ->> 'end')::date and coalesce(t.end_date, 'infinity'::date) > (r ->> 'start')::date) then
          raise exception 'Kamar ini ditempati orang lain pada tanggal itu.';
        end if;
        insert into public.tenants (full_name, whatsapp, occupation, import_id)
        values (r ->> 'name', r ->> 'whatsapp', r ->> 'occupation', v_import) returning id into v_id;
        insert into public.tenancies (tenant_id, room_id, occupant_type, husband_name, status, start_date, end_date, monthly_rate, tenant_gender, deposit_amount)
        values (v_id, v_room, (case when r ->> 'husband' is null then 'single' else 'married_couple' end)::public.occupant_type, r ->> 'husband',
                'ended', (r ->> 'start')::date, (r ->> 'end')::date, (r ->> 'rent')::bigint, r ->> 'gender', 0);

      elsif p_kind = 'costs' then
        select id into v_id from public.expense_categories where lower(name) = lower(r ->> 'category') order by builtin nulls last limit 1;
        if not found then
          insert into public.expense_categories (name, sort_order, import_id) values (r ->> 'category', 500, v_import) returning id into v_id;
        end if;
        insert into public.expenses (category, category_id, description, period_month, amount, due_date, paid_on, notes, import_id)
        values ('lainnya', v_id, r ->> 'name', date_trunc('month', (r ->> 'date')::date)::date, (r ->> 'amount')::bigint,
                (r ->> 'date')::date, (r ->> 'date')::date, r ->> 'notes', v_import);

      else
        select id into v_id from public.facility_types where lower(name) = lower(r ->> 'item') limit 1;
        if not found then
          insert into public.facility_types (name, name_en, per_room, sort_order, import_id)
          values (r ->> 'item', r ->> 'item_en', v_room is not null, 900, v_import) returning id into v_id;
        end if;
        insert into public.facility_items (facility_type_id, room_id, location_note, quantity, condition, purchased_on, purchase_cost, notes, import_id)
        values (v_id, v_room, case when v_room is null then r ->> 'place' end, coalesce((r ->> 'quantity')::int, 1), coalesce(r ->> 'condition', 'tersedia')::public.item_condition,
                (r ->> 'bought')::date, (r ->> 'price')::bigint, r ->> 'notes', v_import);
      end if;
    exception when others then
      raise exception 'Baris %: %', r ->> 'line', sqlerrm;
    end;
  end loop;
  perform set_config('kozin.import', 'off', true);
  perform set_config('kozin.past', 'off', true);
  return v_import;
end;
$$;
revoke all on function public.import_more(text, text, jsonb) from public, anon;
grant execute on function public.import_more(text, text, jsonb) to authenticated;

-- The new kinds are taken back out by this one; undo_import() hands them over.
create function private.undo_more(p_id uuid, p_kind text, p_kos uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind = 'past' then
    if exists (select 1 from public.tenant_documents d join public.tenants n on n.id = d.tenant_id where n.import_id = p_id)
       or exists (select 1 from public.tenants n join public.tenancies t on t.tenant_id = n.id where n.import_id = p_id and (
                    t.status <> 'ended' or t.previous_tenancy_id is not null
                    or exists (select 1 from public.invoices x where x.tenancy_id = t.id)
                    or exists (select 1 from public.tenancies x where x.previous_tenancy_id = t.id)
                    or exists (select 1 from public.contracts x where x.tenancy_id = t.id)
                    or exists (select 1 from public.handovers x where x.tenancy_id = t.id)
                    or exists (select 1 from public.room_photos x where x.tenancy_id = t.id)))
       or exists (select 1 from public.tenants n where n.import_id = p_id and (select count(*) from public.tenancies t where t.tenant_id = n.id) <> 1) then
      raise exception 'Sudah ada catatan baru untuk data dari impor ini, jadi tidak bisa dibatalkan sekaligus.';
    end if;
    delete from public.tenancies t using public.tenants n where t.tenant_id = n.id and n.import_id = p_id and n.property_id = p_kos;
    delete from public.tenants n where n.import_id = p_id and n.property_id = p_kos;
  elsif p_kind = 'costs' then
    if exists (select 1 from public.expenses e where e.import_id = p_id and e.proof_path is not null) then
      raise exception 'Sudah ada catatan baru untuk data dari impor ini, jadi tidak bisa dibatalkan sekaligus.';
    end if;
    delete from public.expenses e where e.import_id = p_id and e.property_id = p_kos;
    delete from public.expense_categories c where c.import_id = p_id and c.property_id = p_kos
       and not exists (select 1 from public.expenses x where x.category_id = c.id)
       and not exists (select 1 from public.recurring_bills x where x.category_id = c.id);
  else
    if exists (select 1 from public.facility_items i where i.import_id = p_id and (i.photo_path is not null or exists (select 1 from public.facility_events x where x.item_id = i.id))) then
      raise exception 'Sudah ada catatan baru untuk data dari impor ini, jadi tidak bisa dibatalkan sekaligus.';
    end if;
    delete from public.facility_items i where i.import_id = p_id and i.property_id = p_kos;
    delete from public.facility_types f where f.import_id = p_id and f.property_id = p_kos
       and not exists (select 1 from public.facility_items x where x.facility_type_id = f.id);
  end if;
  update public.imports set undone_at = now() where id = p_id;
end;
$$;
revoke all on function private.undo_more(uuid, text, uuid) from public, anon, authenticated;

-- 2. Features introduce themselves -------------------------------------------
alter table public.user_preferences
  add column tips_seen text[] not null default '{}' check (cardinality(tips_seen) <= 60),
  add column tip_at timestamptz;  -- when the last one was closed

create function public.tip_seen(p_key text)
returns void language sql set search_path = '' as $$
  insert into public.user_preferences (user_id, tips_seen, tip_at) select auth.uid(), array[p_key], now() where p_key ~ '^[a-z-]{2,30}$'
  on conflict (user_id) do update set tip_at = now(),
    tips_seen = case when p_key = any (public.user_preferences.tips_seen) then public.user_preferences.tips_seen else public.user_preferences.tips_seen || p_key end;
$$;

-- What the tips look at, in one trip. Null for staff. src/lib/tips.ts chooses.
create function public.tip_facts()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_kos uuid := public.current_property_id();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_owner() or not public.sees_finance() then return null; end if;
  return (select jsonb_build_object(
    'seen', coalesce((select u.tips_seen from public.user_preferences u where u.user_id = auth.uid()), '{}'),
    'rested', coalesce((select u.tip_at < now() - interval '20 hours' from public.user_preferences u where u.user_id = auth.uid()), true),
    'units', (select count(*) from public.rooms r where r.property_id = v_kos),
    'living', (select count(*) from public.tenancies t where t.property_id = v_kos and t.status = 'active'),
    'staff', (select count(*) from public.profiles f where f.property_id = v_kos and f.role = 'staff' and f.active),
    'imported', (select coalesce(jsonb_agg(distinct i.kind), '[]') from public.imports i where i.property_id = v_kos and i.undone_at is null),
    'costs', exists (select 1 from public.expenses e where e.property_id = v_kos),
    'items', exists (select 1 from public.facility_items f where f.property_id = v_kos),
    'no_id', (select count(*) from public.tenants n join public.tenancies t on t.tenant_id = n.id and t.status = 'active'
               where n.property_id = v_kos and n.import_id is not null and not exists (select 1 from public.tenant_documents d where d.tenant_id = n.id)),
    'no_id_room', (select r.code from public.tenants n join public.tenancies t on t.tenant_id = n.id and t.status = 'active' join public.rooms r on r.id = t.room_id
               where n.property_id = v_kos and n.import_id is not null and not exists (select 1 from public.tenant_documents d where d.tenant_id = n.id) order by r.code limit 1),
    'paid', exists (select 1 from public.payments p where p.property_id = v_kos and p.voided_at is null and p.reference is distinct from 'Saldo awal: dari impor' and p.reference is distinct from 'Saldo awal: lunas sebelum aplikasi dipakai'),
    'late', (select count(*) from public.invoices i where i.property_id = v_kos and i.kind = 'rent' and i.status in ('unpaid', 'partial') and i.due_date < v_today),
    'wording', exists (select 1 from public.message_templates m where m.property_id = v_kos),
    'signature', exists (select 1 from storage.objects o where o.bucket_id = 'payment-proofs' and o.name in (v_kos::text || '/ttd/' || auth.uid()::text || '.png', 'ttd/' || auth.uid()::text || '.png')),
    'second_step', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified')));
end;
$$;
revoke all on function public.tip_seen(text), public.tip_facts() from public, anon;
grant execute on function public.tip_seen(text), public.tip_facts() to authenticated;

-- 3. May owners delete their account? Kozin's owner decides ------------------
-- private.close_switch.live is now one switch for all of it: off (as it is) =
-- no owner sees the button, asks or loses anything; on = asking works and the
-- nightly job deletes.
create function public.close_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_kozin() then return null; end if;
  return jsonb_build_object('on', (select w.live from private.close_switch w), 'asked', (select count(*) from private.closing));
end;
$$;
create function public.set_close_open(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Jakarta')::date + 3;
begin
  if not private.is_kozin() or p_on is null then
    raise exception 'Tidak diizinkan.' using errcode = '42501';
  end if;
  if p_on and not (select w.live from private.close_switch w) then
    -- Whoever asked before it was turned off isn't deleted the same night:
    -- three more days, and the email about that goes out (again).
    delete from private.notices n using private.closing c where n.property_id = c.property_id and n.kind = 'closing3' and c.delete_on < v_day;
    update private.closing set delete_on = v_day where delete_on < v_day;
  end if;
  update private.close_switch set live = p_on where only_row;  -- Supabase refuses an update without a where
end;
$$;
revoke all on function public.close_state(), public.set_close_open(boolean) from public, anon;
grant execute on function public.close_state(), public.set_close_open(boolean) to authenticated;

do $do$
declare
  v_def text;
  r record;
begin
  for r in select * from (values
    ('public.close_ask(text,text)', E'begin\n  if (v_f ->> ''founding'')', E'begin\n  if not (select w.live from private.close_switch w) then\n    raise exception ''Hapus akun sedang ditutup. Tulis ke info@kozin.id.'';\n  end if;\n  if (v_f ->> ''founding'')'),
    ('public.my_plan()', '''closing_on'', (select', '''close_open'', (select w.live from private.close_switch w), ''closing_on'', (select'),
    ('public.notice_claim(text)', 'from private.closing c where c.delete_on - v_today between 0 and 3', 'from private.closing c where c.delete_on - v_today between 0 and 3 and (select w.live from private.close_switch w)'),
    ('public.notice_claim(text)', 'when n.kind in (''closing'', ''closing3'') then exists', 'when n.kind in (''closing'', ''closing3'') then (select w.live from private.close_switch w) and exists'),
    ('public.undo_import(uuid)', E'raise exception ''Impor ini tidak bisa dibatalkan lagi.'';\n  end if;', E'raise exception ''Impor ini tidak bisa dibatalkan lagi.'';\n  end if;\n  if (select i.kind from public.imports i where i.id = p_id) <> ''tenants'' then\n    perform private.undo_more(p_id, (select i.kind from public.imports i where i.id = p_id), v_kos);\n    return;\n  end if;')
  ) v (fn, a, b) loop
    select replace(pg_get_functiondef(r.fn::regprocedure), E'\r', '') into v_def;
    r.a := replace(r.a, E'\r', ''); r.b := replace(r.b, E'\r', '');
    if (length(v_def) - length(replace(v_def, r.a, ''))) / length(r.a) <> 1 then
      raise exception '%: expected one match for %', r.fn, r.a;
    end if;
    execute replace(v_def, r.a, r.b);
  end loop;
end $do$;
