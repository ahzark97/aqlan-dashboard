-- 0048: the owner's own expense categories (docs/CUSTOMIZE-SPEC.md §2).
-- expense_categories holds every category: the 8 built-ins (linked to the
-- old enum, so automatic bills and old reports keep working) and the
-- owner's own. Built-ins can be renamed, hidden and reordered, never
-- deleted. expenses / recurring_bills get category_id; a trigger keeps the
-- old enum column in step (custom categories store 'lainnya').

create table if not exists public.expense_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 2 and 40),
  builtin    public.expense_category unique,
  hidden     boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists expense_categories_name_key on public.expense_categories (lower(btrim(name)));

alter table public.expense_categories enable row level security;
drop policy if exists expense_categories_select on public.expense_categories;
create policy expense_categories_select on public.expense_categories
  for select to authenticated using (public.is_staff());
drop policy if exists expense_categories_owner_write on public.expense_categories;
create policy expense_categories_owner_write on public.expense_categories
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
revoke all on public.expense_categories from anon;
grant select, insert, update, delete on public.expense_categories to authenticated;

-- Built-ins can't be deleted (komisi and perawatan are created automatically).
create or replace function public.expense_categories_keep_builtin()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.builtin is not null then
    raise exception 'Jenis bawaan tidak bisa dihapus, hanya disembunyikan.';
  end if;
  return old;
end;
$$;
drop trigger if exists expense_categories_keep_builtin on public.expense_categories;
create trigger expense_categories_keep_builtin before delete on public.expense_categories
  for each row execute function public.expense_categories_keep_builtin();

insert into public.expense_categories (name, builtin, sort_order) values
  ('Listrik gedung',   'listrik_gedung', 10),
  ('Air PAM',          'air_pam',        20),
  ('Internet',         'internet',       30),
  ('Gaji penjaga',     'gaji_penjaga',   40),
  ('Layanan online',   'layanan_online', 50),
  ('Komisi agen',      'komisi',         60),
  ('Perawatan gedung', 'perawatan',      70),
  ('Lainnya',          'lainnya',        900)
on conflict (builtin) do nothing;

alter table public.recurring_bills
  add column if not exists category_id uuid references public.expense_categories (id);
alter table public.expenses
  add column if not exists category_id uuid references public.expense_categories (id);
create index if not exists expenses_category_id_idx on public.expenses (category_id);
create index if not exists recurring_bills_category_id_idx on public.recurring_bills (category_id);

-- Keep category (enum) and category_id in step on every write.
-- expenses from a standing bill take that bill's category.
create or replace function public.expense_category_sync()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_builtin public.expense_category;
begin
  if tg_table_name = 'expenses' and new.category_id is null then
    if new.recurring_bill_id is not null then
      select category_id into new.category_id from public.recurring_bills where id = new.recurring_bill_id;
    end if;
  end if;
  if new.category_id is null then
    select id into new.category_id from public.expense_categories where builtin = new.category;
  else
    select builtin into v_builtin from public.expense_categories where id = new.category_id;
    if not found then
      raise exception 'Jenis pengeluaran tidak dikenal.';
    end if;
    new.category := coalesce(v_builtin, 'lainnya');
  end if;
  return new;
end;
$$;
drop trigger if exists expenses_category_sync on public.expenses;
create trigger expenses_category_sync before insert or update of category, category_id on public.expenses
  for each row execute function public.expense_category_sync();
drop trigger if exists recurring_bills_category_sync on public.recurring_bills;
create trigger recurring_bills_category_sync before insert or update of category, category_id on public.recurring_bills
  for each row execute function public.expense_category_sync();

update public.recurring_bills b set category_id = c.id
  from public.expense_categories c where c.builtin = b.category and b.category_id is null;
update public.expenses e set category_id = c.id
  from public.expense_categories c where c.builtin = e.category and e.category_id is null;
