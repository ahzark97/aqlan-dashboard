-- 0057: Kozin subscriptions, paid through Midtrans (docs/PAYMENT-GATEWAY-PLAN.md).
-- A kos OWNER pays Kozin for Basic, Pro or Juragan. Tenants' rent has nothing
-- to do with this.
--
-- The app's server proves itself with a long random password (GATEWAY_SECRET);
-- only its SHA-256 hash is stored, in private.app_secrets under 'gateway' (set
-- outside this file). Prices live in src/lib/site.ts and are passed in by the
-- server, so a visitor can't call these functions with a price of their own.
--
-- Rules: one Midtrans payment counts once; days already paid for are never
-- lost; test (sandbox) payments never change a subscription.
-- Not here yet: room and staff limits, read-only after expiry, trials. Those
-- come with sign-up (docs/MULTI-OWNER-PLAN.md).

create table if not exists public.subscriptions (
  id           uuid primary key default gen_random_uuid(),
  plan         text not null default 'free' check (plan in ('free', 'basic', 'pro', 'juragan')),
  paid_until   date,                     -- last paid day; null = never paid
  monthly_rate bigint,                   -- rupiah per month last paid, to convert leftover days
  comped       boolean not null default false,  -- free of charge, never expires
  created_at   timestamptz not null default now()
);

create table if not exists public.subscription_orders (
  order_id        text primary key check (order_id ~ '^KZN-[0-9a-f]{20}$'),
  subscription_id uuid not null references public.subscriptions (id) on delete restrict,
  plan            text not null check (plan in ('basic', 'pro', 'juragan')),
  months          smallint not null check (months in (1, 12)),
  amount          bigint not null check (amount > 0),
  sandbox         boolean not null,
  status          text not null default 'new'
    check (status in ('new', 'pending', 'settlement', 'expire', 'cancel', 'deny', 'failure', 'refund')),
  redirect_url    text,
  method_label    text,
  transaction_id  text unique,
  paid_at         timestamptz,
  covers_until    date,                  -- paid_until after this payment
  review_reason   text,                  -- set = Kozin must look at it
  created_at      timestamptz not null default now()
);
create index if not exists subscription_orders_sub_idx on public.subscription_orders (subscription_id, created_at desc);
create index if not exists subscription_orders_open_idx on public.subscription_orders (created_at) where status in ('new', 'pending');

-- The first kos is Kozin's own: Pro, free of charge.
insert into public.subscriptions (plan, comped)
select 'pro', true where not exists (select 1 from public.subscriptions);

-- Owners read; nobody writes directly.
alter table public.subscriptions enable row level security;
alter table public.subscription_orders enable row level security;
revoke all on public.subscriptions, public.subscription_orders from anon, authenticated;
grant select on public.subscriptions, public.subscription_orders to authenticated;

-- Which subscription the signed-in owner pays for. One kos for now; when
-- other owners join, this function is the only thing that has to change.
create or replace function public.current_subscription_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select s.id from public.subscriptions s where (select public.is_owner()) order by s.created_at limit 1;
$$;
revoke all on function public.current_subscription_id() from public, anon;
grant execute on function public.current_subscription_id() to authenticated;

drop policy if exists subscriptions_owner_read on public.subscriptions;
create policy subscriptions_owner_read on public.subscriptions
  for select to authenticated using (id = (select public.current_subscription_id()));
drop policy if exists subscription_orders_owner_read on public.subscription_orders;
create policy subscription_orders_owner_read on public.subscription_orders
  for select to authenticated using (subscription_id = (select public.current_subscription_id()));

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

-- Starts a payment, or returns the one already open for the same choice.
-- Needs both a signed-in owner and the server's password. 'stale' lists other
-- open payments, so the server can close them at Midtrans.
create or replace function public.subscription_start(
  p_secret text, p_plan text, p_months int, p_amount bigint, p_sandbox boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_sub   public.subscriptions;
  v_order public.subscription_orders;
  v_stale jsonb;
begin
  perform private.check_gateway_secret(p_secret);
  select * into v_sub from public.subscriptions where id = public.current_subscription_id() for update;
  if not found then
    raise exception 'Not allowed';
  end if;
  if v_sub.comped and not p_sandbox then
    raise exception 'Kos ini gratis, tidak perlu membayar.';
  end if;

  select * into v_order from public.subscription_orders o
   where o.subscription_id = v_sub.id and o.sandbox = p_sandbox and o.plan = p_plan
     and o.months = p_months and o.amount = p_amount
     and o.status in ('new', 'pending') and o.redirect_url is not null
     and o.created_at > now() - interval '20 hours'
   order by o.created_at desc limit 1;
  if not found then
    insert into public.subscription_orders (order_id, subscription_id, plan, months, amount, sandbox)
    values ('KZN-' || left(replace(gen_random_uuid()::text, '-', ''), 20), v_sub.id, p_plan, p_months, p_amount, p_sandbox)
    returning * into v_order;
  end if;

  select coalesce(jsonb_agg(o.order_id), '[]'::jsonb) into v_stale
    from public.subscription_orders o
   where o.subscription_id = v_sub.id and o.sandbox = p_sandbox
     and o.order_id <> v_order.order_id and o.status in ('new', 'pending');
  return jsonb_build_object('order_id', v_order.order_id, 'redirect_url', v_order.redirect_url, 'stale', v_stale);
end;
$$;

create or replace function public.subscription_opened(p_secret text, p_order_id text, p_redirect_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_gateway_secret(p_secret);
  update public.subscription_orders set redirect_url = p_redirect_url
   where order_id = p_order_id and redirect_url is null;
end;
$$;

-- The one way a payment gets in. p_* come from Midtrans' own status answer,
-- never from the message alone. Safe to call again and again.
create or replace function public.subscription_settle(
  p_secret text, p_order_id text, p_status text, p_transaction_id text,
  p_amount bigint, p_method text, p_paid_at timestamptz, p_sandbox boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_o     public.subscription_orders;
  v_sub   public.subscriptions;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_left  int;
  v_rate  bigint;
  v_until date;
begin
  perform private.check_gateway_secret(p_secret);
  select * into v_o from public.subscription_orders where order_id = p_order_id for update;
  if not found or v_o.sandbox is distinct from p_sandbox then
    return 'unknown';
  end if;

  if p_status = 'refund' then
    if v_o.status = 'refund' then
      return 'already';
    end if;
    update public.subscription_orders
       set status = 'refund',
           review_reason = case when v_o.sandbox then null else 'Uang dikembalikan. Sesuaikan masa aktif langganan.' end
     where order_id = v_o.order_id;
    return 'refund';
  end if;
  if v_o.status in ('settlement', 'refund') then
    return 'already';
  end if;
  if p_status <> 'settlement' then
    update public.subscription_orders
       set status = p_status, transaction_id = coalesce(p_transaction_id, transaction_id),
           method_label = coalesce(left(p_method, 30), method_label)
     where order_id = v_o.order_id;
    return p_status;
  end if;

  if not v_o.sandbox and p_amount = v_o.amount then
    select * into v_sub from public.subscriptions where id = v_o.subscription_id for update;
    v_left := greatest(coalesce(v_sub.paid_until, v_today) - v_today, 0);
    v_rate := v_o.amount / v_o.months;
    -- Changing plan: leftover days keep their value in rupiah.
    if v_sub.plan <> v_o.plan and v_sub.monthly_rate is not null then
      v_left := (v_left * v_sub.monthly_rate / v_rate)::int;
    end if;
    v_until := (v_today + v_left + make_interval(months => v_o.months))::date;
    update public.subscriptions
       set plan = v_o.plan, paid_until = v_until, monthly_rate = v_rate
     where id = v_sub.id;
  end if;

  update public.subscription_orders
     set status = 'settlement', transaction_id = p_transaction_id, method_label = left(p_method, 30),
         paid_at = coalesce(p_paid_at, now()), covers_until = v_until,
         review_reason = case when not v_o.sandbox and v_until is null
                              then 'Jumlah yang diterima berbeda dari harga paket.' end
   where order_id = v_o.order_id;
  return case when v_o.sandbox then 'test' when v_until is null then 'review' else 'paid' end;
end;
$$;

-- Payments still open, for the hourly check that catches missed messages.
create or replace function public.subscription_open_orders(p_secret text, p_sandbox boolean)
returns setof text language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_gateway_secret(p_secret);
  return query select o.order_id from public.subscription_orders o
    where o.sandbox = p_sandbox and o.status in ('new', 'pending')
      and o.created_at > now() - interval '3 days'
    order by o.created_at limit 50;
end;
$$;

revoke all on function public.subscription_start(text, text, int, bigint, boolean),
  public.subscription_opened(text, text, text), public.subscription_open_orders(text, boolean),
  public.subscription_settle(text, text, text, text, bigint, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.subscription_start(text, text, int, bigint, boolean) to authenticated;
grant execute on function public.subscription_opened(text, text, text), public.subscription_open_orders(text, boolean),
  public.subscription_settle(text, text, text, text, bigint, text, timestamptz, boolean) to anon, authenticated;
