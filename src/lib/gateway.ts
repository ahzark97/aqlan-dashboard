import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { closePayment, createPayment, getStatus, isSandbox, snapToken } from "@/lib/midtrans";
import { PLANS, type Plan } from "@/lib/site";

// Kozin subscriptions: kos owners paying for a plan (migration 0057).
// Prices come from PLANS in site.ts, the same list the landing page shows.

const secret = () => process.env.GATEWAY_SECRET ?? "";
export const gatewayReady = () => Boolean(secret() && process.env.MIDTRANS_SERVER_KEY && process.env.MIDTRANS_CLIENT_KEY);

export type Months = 1 | 12;
export type Subscription = { plan: Plan["id"]; paid_until: string | null; trial_until: string | null; comped: boolean };
export type Order = {
  order_id: string;
  plan: Plan["id"];
  months: number;
  amount: number;
  status: string;
  sandbox: boolean;
  method_label: string | null;
  paid_at: string | null;
  covers_until: string | null;
  review_reason: string | null;
};

export function priceOf(planId: string, months: Months): { plan: Plan; amount: number } | null {
  const plan = PLANS.find((p) => p.id === planId);
  const amount = months === 12 ? plan?.yearly : plan?.price;
  return plan && !plan.soon && amount ? { plan, amount } : null;
}

// The signed-in owner's own subscription and latest payments (RLS).
export async function loadSubscription(): Promise<{ sub: Subscription; orders: Order[] } | null> {
  const db = await createClient();
  const [{ data: sub }, { data: orders }] = await Promise.all([
    db.from("subscriptions").select("*").maybeSingle(),
    db
      .from("subscription_orders")
      .select("order_id, plan, months, amount, status, sandbox, method_label, paid_at, covers_until, review_reason")
      .order("created_at", { ascending: false })
      .limit(24),
  ]);
  return sub ? { sub: sub as Subscription, orders: (orders ?? []) as Order[] } : null;
}

// Midtrans' messages arrive without a signed-in user: the publishable key
// plus the server's password.
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const db = createAnonClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false } });
  const { data, error } = await db.rpc(fn, { p_secret: secret(), ...args });
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

// Returns the token that opens Midtrans' window for this choice, reusing a
// payment that is still open.
export async function startPayment(plan: Plan, months: Months, amount: number, finish: string): Promise<string> {
  const db = await createClient(); // as the owner: the database checks who asks
  const { data, error } = await db.rpc("subscription_start", {
    p_secret: secret(),
    p_plan: plan.id,
    p_months: months,
    p_amount: amount,
    p_sandbox: isSandbox(),
  });
  if (error) throw new Error(`subscription_start: ${error.message}`);
  const o = data as { order_id: string; redirect_url: string | null; stale: string[] };
  await Promise.all(o.stale.map(closePayment));
  if (o.redirect_url) return snapToken(o.redirect_url);
  const url = await createPayment({
    order_id: o.order_id,
    amount,
    item: `Kozin ${plan.name}, ${months === 12 ? "1 tahun" : "1 bulan"}`,
    finish,
  });
  const token = snapToken(url);
  await rpc("subscription_opened", { p_order_id: o.order_id, p_redirect_url: url });
  return token;
}

// Asks Midtrans about one payment and books the answer. Returns what
// happened: paid, already, review, test, pending, expire, … or "unknown".
export async function syncOrder(orderId: string): Promise<string> {
  const s = await getStatus(orderId);
  if (!s) return "unknown";
  const result = await rpc<string>("subscription_settle", {
    p_order_id: s.order_id,
    p_status: s.status,
    p_transaction_id: s.transaction_id,
    p_amount: s.amount,
    p_method: s.method,
    p_paid_at: s.paid_at,
    p_sandbox: isSandbox(),
  });
  // Money that needs a person: shows up in Sentry, order number only.
  if (result === "review" || result === "refund") {
    const { captureMessage } = await import("@sentry/nextjs");
    captureMessage(`Subscription payment needs a look (${result}): ${s.order_id}`, "warning");
  }
  return result;
}

export const openOrders = () => rpc<string[]>("subscription_open_orders", { p_sandbox: isSandbox() });
