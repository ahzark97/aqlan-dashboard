-- 0054: monthly fees go ON the rent bill, not beside it (owner's choice).
-- Each new rent bill adds the active fees for its room: fees_amount holds
-- their total, fees_label their names ("Air Rp50.000, Parkir Rp30.000"),
-- and amount = rent (after any discount) + fees. Discount recalculation and
-- the pay-ahead quote keep the fees in. The separate fee bills from 0051
-- were never used (no fees existed), so their triggers go.

alter table public.invoices
  add column if not exists fees_amount bigint not null default 0 check (fees_amount >= 0),
  add column if not exists fees_label text;

drop trigger if exists invoices_add_monthly_fees on public.invoices;
drop trigger if exists invoices_void_monthly_fees on public.invoices;
drop function if exists public.add_monthly_fees();
drop function if exists public.void_monthly_fees();

-- Runs after invoices_apply_rent_discount (BEFORE triggers fire by name).
create or replace function public.add_fees_to_rent()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_sum bigint;
  v_label text;
begin
  if new.kind <> 'rent' or new.period_start is null then
    return new;
  end if;
  select coalesce(sum(f.amount), 0),
         string_agg(f.name || ' Rp' || replace(to_char(f.amount, 'FM999,999,999'), ',', '.'), ', ' order by f.sort_order, f.created_at)
    into v_sum, v_label
  from public.monthly_fees f
  join public.tenancies t on t.id = new.tenancy_id
  where f.active
    and new.period_start >= f.starts_on
    and (f.all_rooms or exists (select 1 from public.monthly_fee_rooms fr where fr.fee_id = f.id and fr.room_id = t.room_id));
  new.fees_amount := v_sum;
  new.fees_label := nullif(v_label, '');
  new.amount := new.amount + v_sum;
  return new;
end;
$$;
drop trigger if exists invoices_zz_monthly_fees on public.invoices;
create trigger invoices_zz_monthly_fees before insert on public.invoices
  for each row execute function public.add_fees_to_rent();

create or replace function public.recalc_rent_discounts(p_tenancy_id uuid, p_from integer, p_to integer)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer := 0;
  i record;
  r record;
begin
  if not public.is_owner() then
    raise exception 'Hanya pemilik yang bisa mengubah potongan sewa.';
  end if;
  for i in
    select inv.* from public.invoices inv
    where inv.tenancy_id = p_tenancy_id and inv.kind = 'rent' and inv.status = 'unpaid'
      and inv.period_index between p_from and p_to
      and not exists (select 1 from public.payments p where p.invoice_id = inv.id and p.voided_at is null)
  loop
    select * into r from public.rent_after_discount(p_tenancy_id, i.period_index);
    continue when r.discount = 0 and i.discount_amount = 0;
    continue when r.discount = i.discount_amount and r.label is not distinct from i.discount_label
                  and r.base - r.discount + i.fees_amount = i.amount;
    update public.invoices
       set amount = r.base - r.discount + i.fees_amount,
           base_amount = case when r.discount > 0 then r.base end,
           discount_amount = r.discount,
           discount_label = r.label
     where id = i.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.prepay_quote(p_tenancy_id uuid, p_months integer,
  out first_due date, out last_due date, out normal bigint, out discount bigint, out total bigint)
returns record language plpgsql set search_path = '' as $$
declare
  v_n0 integer;
begin
  begin
    v_n0 := public.prepay_prepare(p_tenancy_id, p_months);
    select min(i.due_date), max(i.due_date),
           sum(coalesce(i.base_amount, i.amount - i.fees_amount) + i.fees_amount),
           sum(i.discount_amount), sum(i.amount)
      into first_due, last_due, normal, discount, total
    from public.invoices i
    where i.tenancy_id = p_tenancy_id and i.kind = 'rent' and i.status <> 'void'
      and i.period_index between v_n0 and v_n0 + p_months - 1;
    raise exception using errcode = 'P0099', message = 'quote';
  exception when sqlstate 'P0099' then null;
  end;
end;
$$;

create or replace view public.invoice_overview with (security_invoker = true) as
SELECT i.id, i.kind, i.period_index, i.period_start, i.period_end, i.description, i.amount, i.due_date, i.status,
  CASE WHEN (i.status = 'paid'::invoice_status) THEN 'Lunas'::text WHEN (i.status = 'void'::invoice_status) THEN 'Batal'::text WHEN (((now() AT TIME ZONE 'Asia/Jakarta'::text))::date > i.due_date) THEN 'Terlambat'::text WHEN (i.status = 'partial'::invoice_status) THEN 'Kurang bayar'::text ELSE 'Belum bayar'::text END AS status_label,
  COALESCE(p.paid, (0)::numeric) AS paid_amount,
  ((i.amount)::numeric - COALESCE(p.paid, (0)::numeric)) AS remaining,
  CASE WHEN (i.status = ANY (ARRAY['unpaid'::invoice_status, 'partial'::invoice_status])) THEN GREATEST(0, (((now() AT TIME ZONE 'Asia/Jakarta'::text))::date - i.due_date)) ELSE 0 END AS days_late,
  ((i.status = ANY (ARRAY['unpaid'::invoice_status, 'partial'::invoice_status])) AND (((now() AT TIME ZONE 'Asia/Jakarta'::text))::date > (i.due_date + (s.overdue_grace_days)::integer))) AS needs_alert,
  t.id AS tenancy_id, t.occupant_type, r.code AS room_code, tn.full_name AS tenant_name, tn.whatsapp,
  i.base_amount, i.discount_amount, i.discount_label,
  i.fees_amount, i.fees_label
FROM invoices i
  JOIN tenancies t ON t.id = i.tenancy_id
  JOIN rooms r ON r.id = t.room_id
  JOIN tenants tn ON tn.id = t.tenant_id
  CROSS JOIN property_settings s
  LEFT JOIN LATERAL (SELECT sum(payments.amount) AS paid FROM payments WHERE payments.invoice_id = i.id AND payments.voided_at IS NULL) p ON true;
