-- 0058: automatic payments (docs/PAYMENT-GATEWAY-PLAN.md).
-- A tenant opens kozin.id/bayar/<code>, pays on Midtrans' page, and the bill
-- is marked paid here. No login is involved, so the server proves itself with
-- a long random password (GATEWAY_SECRET); only its SHA-256 hash is stored,
-- in private.app_secrets under 'gateway' (set outside this file).
--
-- Rules:
--  * one Midtrans payment is recorded at most once;
--  * the normal payment rules still apply (no overpaying, no void bills);
--    money that can't be booked is kept as "needs review", never dropped;
--  * test (sandbox) payments never touch the books.

-- An automatic payment has no person behind it.
alter table public.payments alter column recorded_by drop not null;

create table if not exists public.gateway_orders (
  order_id       text primary key check (order_id ~ '^KZN-[0-9a-f]{20}$'),
  invoice_id     uuid not null references public.invoices (id) on delete restrict,
  amount         bigint not null check (amount > 0),
  sandbox        boolean not null,
  status         text not null default 'new'
    check (status in ('new', 'pending', 'settlement', 'expire', 'cancel', 'deny', 'failure', 'refund')),
  redirect_url   text,
  method_label   text,
  transaction_id text unique,
  paid_at        timestamptz,
  payment_id     uuid unique references public.payments (id),
  review_reason  text,                       -- set = the owner must look at it
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists gateway_orders_invoice_idx on public.gateway_orders (invoice_id, created_at desc);
create index if not exists gateway_orders_open_idx on public.gateway_orders (created_at) where status in ('new', 'pending');
create index if not exists gateway_orders_review_idx on public.gateway_orders (created_at) where review_reason is not null and reviewed_at is null;

alter table public.gateway_orders enable row level security;
revoke all on public.gateway_orders from anon, authenticated;
-- Owners read, and may only tick off "checked". Everything else goes through
-- the functions below.
grant select, update (reviewed_at) on public.gateway_orders to authenticated;
drop policy if exists gateway_orders_owner_read on public.gateway_orders;
create policy gateway_orders_owner_read on public.gateway_orders
  for select to authenticated using ((select public.is_owner()));
drop policy if exists gateway_orders_owner_review on public.gateway_orders;
create policy gateway_orders_owner_review on public.gateway_orders
  for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

create or replace function private.check_gateway_secret(p_secret text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.app_secrets s
                 where s.name = 'gateway'
                   and s.sha256_hex = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')) then
    raise exception 'Not allowed';
  end if;
end;
$$;
revoke all on function private.check_gateway_secret(text) from public, anon, authenticated;

-- What the tenant's page shows. No phone, no full name, no other bills.
create or replace function public.gateway_bill(p_secret text, p_invoice_id uuid, p_sandbox boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb;
begin
  perform private.check_gateway_secret(p_secret);
  select jsonb_build_object(
    'id', i.id, 'kind', i.kind, 'period_start', i.period_start, 'period_end', i.period_end,
    'description', i.description, 'due_date', i.due_date, 'status', i.status,
    'amount', i.amount,
    'remaining', i.amount - coalesce((select sum(p.amount) from public.payments p
                                      where p.invoice_id = i.id and p.voided_at is null), 0),
    'room', r.code, 'kos', s.property_name,
    'tenant', split_part(btrim(tn.full_name), ' ', 1)
              || coalesce(' ' || nullif(left(split_part(btrim(tn.full_name), ' ', 2), 1), '') || '.', ''),
    'order', (select jsonb_build_object('order_id', o.order_id, 'status', o.status, 'sandbox', o.sandbox,
                                        'amount', o.amount, 'method', o.method_label, 'paid_at', o.paid_at,
                                        'booked', o.payment_id is not null,
                                        'checking', o.review_reason is not null and o.reviewed_at is null)
              from public.gateway_orders o where o.invoice_id = i.id and o.sandbox = p_sandbox
              -- money waiting for the owner first; on a paid bill, what paid it
              order by (o.review_reason is not null and o.reviewed_at is null) desc,
                       (i.status = 'paid' and o.payment_id is not null) desc, o.created_at desc limit 1))
    into v
    from public.invoices i
    join public.tenancies t on t.id = i.tenancy_id
    join public.rooms r on r.id = t.room_id
    join public.tenants tn on tn.id = t.tenant_id
    cross join public.property_settings s
   where i.id = p_invoice_id;
  return v;
end;
$$;

-- Starts a payment for everything still owed, or returns the one already
-- open for the same amount. 'stale' lists open ones for another amount, so
-- the server can close them at Midtrans.
create or replace function public.gateway_start(p_secret text, p_invoice_id uuid, p_sandbox boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_inv   public.invoices;
  v_left  bigint;
  v_order public.gateway_orders;
  v_stale jsonb;
begin
  perform private.check_gateway_secret(p_secret);
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found or v_inv.status not in ('unpaid', 'partial') then
    raise exception 'Tagihan ini sudah tidak bisa dibayar.';
  end if;
  select v_inv.amount - coalesce(sum(p.amount), 0) into v_left
    from public.payments p where p.invoice_id = v_inv.id and p.voided_at is null;

  select * into v_order from public.gateway_orders o
   where o.invoice_id = v_inv.id and o.sandbox = p_sandbox and o.amount = v_left
     and o.status in ('new', 'pending') and o.redirect_url is not null
     and o.created_at > now() - interval '20 hours'
   order by o.created_at desc limit 1;
  if not found then
    insert into public.gateway_orders (order_id, invoice_id, amount, sandbox)
    values ('KZN-' || left(replace(gen_random_uuid()::text, '-', ''), 20), v_inv.id, v_left, p_sandbox)
    returning * into v_order;
  end if;

  select coalesce(jsonb_agg(o.order_id), '[]'::jsonb) into v_stale
    from public.gateway_orders o
   where o.invoice_id = v_inv.id and o.sandbox = p_sandbox and o.order_id <> v_order.order_id
     and o.status in ('new', 'pending');
  return jsonb_build_object('order_id', v_order.order_id, 'amount', v_order.amount,
                            'redirect_url', v_order.redirect_url, 'stale', v_stale);
end;
$$;

create or replace function public.gateway_opened(p_secret text, p_order_id text, p_redirect_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_gateway_secret(p_secret);
  update public.gateway_orders set redirect_url = p_redirect_url
   where order_id = p_order_id and redirect_url is null;
end;
$$;

-- The one way an online payment gets in. p_* come from Midtrans' own status
-- answer, never from the message alone. Safe to call again and again.
create or replace function public.gateway_settle(
  p_secret text, p_order_id text, p_status text, p_transaction_id text,
  p_amount bigint, p_method text, p_paid_at timestamptz, p_sandbox boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_o      public.gateway_orders;
  v_pay    uuid;
  v_review text;
begin
  perform private.check_gateway_secret(p_secret);
  select * into v_o from public.gateway_orders where order_id = p_order_id for update;
  if not found or v_o.sandbox is distinct from p_sandbox then
    return 'unknown';
  end if;

  if p_status = 'refund' then
    if v_o.status <> 'refund' then
      update public.gateway_orders
         set status = 'refund', reviewed_at = null,
             review_reason = case when v_o.sandbox then null
               else 'Dikembalikan lewat Midtrans. Batalkan pembayarannya di tagihan.' end
       where order_id = v_o.order_id;
    end if;
    return 'refund';
  end if;
  if v_o.status in ('settlement', 'refund') then
    return 'already';
  end if;
  if p_status <> 'settlement' then
    update public.gateway_orders
       set status = p_status, transaction_id = coalesce(p_transaction_id, transaction_id),
           method_label = coalesce(left(p_method, 30), method_label)
     where order_id = v_o.order_id;
    return p_status;
  end if;

  if not v_o.sandbox then
    if p_amount is distinct from v_o.amount then
      v_review := 'Jumlah yang diterima berbeda dari tagihan.';
    else
      begin
        insert into public.payments (invoice_id, amount, paid_on, method, method_label, reference, recorded_by)
        values (v_o.invoice_id, v_o.amount,
                least((coalesce(p_paid_at, now()) at time zone 'Asia/Jakarta')::date, (now() at time zone 'Asia/Jakarta')::date),
                'gateway', left(p_method, 30), v_o.order_id, null)
        returning id into v_pay;
      exception when raise_exception then
        v_review := sqlerrm;  -- already paid, part paid by hand, or void
      end;
    end if;
  end if;

  update public.gateway_orders
     set status = 'settlement', transaction_id = p_transaction_id, method_label = left(p_method, 30),
         paid_at = coalesce(p_paid_at, now()), payment_id = v_pay, review_reason = v_review
   where order_id = v_o.order_id;
  return case when v_o.sandbox then 'test' when v_pay is not null then 'paid' else 'review' end;
end;
$$;

-- Payments still open, for the hourly check that catches missed messages.
create or replace function public.gateway_open_orders(p_secret text, p_sandbox boolean)
returns setof text language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_gateway_secret(p_secret);
  return query select o.order_id from public.gateway_orders o
    where o.sandbox = p_sandbox and o.status in ('new', 'pending')
      and o.created_at > now() - interval '3 days'
    order by o.created_at limit 50;
end;
$$;

revoke all on function public.gateway_bill(text, uuid, boolean), public.gateway_start(text, uuid, boolean),
  public.gateway_opened(text, text, text), public.gateway_open_orders(text, boolean),
  public.gateway_settle(text, text, text, text, bigint, text, timestamptz, boolean) from public;
grant execute on function public.gateway_bill(text, uuid, boolean), public.gateway_start(text, uuid, boolean),
  public.gateway_opened(text, text, text), public.gateway_open_orders(text, boolean),
  public.gateway_settle(text, text, text, text, bigint, text, timestamptz, boolean) to anon, authenticated;
