import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { SITE_URL } from "@/lib/site-url";
import type { InvoiceRow } from "@/lib/invoices";
import { closePayment, createPayment, getStatus, isSandbox } from "@/lib/midtrans";

// Automatic payments: private links, and the database side (migration 0058).

const secret = () => process.env.GATEWAY_SECRET ?? "";
// Set up at all (test or live)?
export const gatewayReady = () => Boolean(secret() && process.env.MIDTRANS_SERVER_KEY);
// Live, so tenants may get the link. In test mode only the owner sees it.
export const gatewayLive = () => gatewayReady() && !isSandbox();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sign = (id: Buffer) => createHmac("sha256", secret()).update("bayar:").update(id).digest().subarray(0, 9);

// kozin.id/bayar/<code>: the bill's id plus a signature, so codes can't be
// made up. Changing GATEWAY_SECRET makes every old link stop working.
export function payCode(invoiceId: string): string {
  const id = Buffer.from(invoiceId.replace(/-/g, ""), "hex");
  return Buffer.concat([id, sign(id)]).toString("base64url");
}
export function invoiceFromCode(code: string): string | null {
  if (!gatewayReady() || !/^[\w-]{34}$/.test(code)) return null;
  const raw = Buffer.from(code, "base64url");
  if (raw.length !== 25 || !timingSafeEqual(raw.subarray(16), sign(raw.subarray(0, 16)))) return null;
  const id = raw.subarray(0, 16).toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  return UUID.test(id) ? id : null;
}
// Adds the link used in WhatsApp messages (only when payments are live).
export function withPayUrl(inv: InvoiceRow): InvoiceRow {
  return gatewayLive() ? { ...inv, pay_url: `${SITE_URL}/bayar/${payCode(inv.id)}` } : inv;
}

export type PayBill = Pick<InvoiceRow, "kind" | "period_start" | "period_end" | "description" | "due_date" | "status"> & {
  id: string;
  amount: number;
  remaining: number;
  room: string;
  kos: string;
  tenant: string;
  order: { order_id: string; status: string; sandbox: boolean; amount: number; method: string | null; paid_at: string | null; booked: boolean; checking: boolean } | null;
};

// No signed-in user here: the publishable key plus the server's password.
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const db = createClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false } });
  const { data, error } = await db.rpc(fn, { p_secret: secret(), ...args });
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

export const loadBill = (invoiceId: string) => rpc<PayBill | null>("gateway_bill", { p_invoice_id: invoiceId, p_sandbox: isSandbox() });

// Returns Midtrans' page for this bill, reusing one that is still open.
export async function startPayment(bill: PayBill, item: string, finish: string): Promise<string> {
  const sandbox = isSandbox();
  const o = await rpc<{ order_id: string; amount: number; redirect_url: string | null; stale: string[] }>("gateway_start", {
    p_invoice_id: bill.id,
    p_sandbox: sandbox,
  });
  await Promise.all(o.stale.map(closePayment));
  if (o.redirect_url) return o.redirect_url;
  const url = await createPayment({ order_id: o.order_id, amount: Number(o.amount), item, finish });
  await rpc("gateway_opened", { p_order_id: o.order_id, p_redirect_url: url });
  return url;
}

// Asks Midtrans about one payment and books the answer. Returns what
// happened: paid, already, review, test, pending, expire, … or "unknown".
export async function syncOrder(orderId: string): Promise<string> {
  const s = await getStatus(orderId);
  if (!s) return "unknown";
  return rpc<string>("gateway_settle", {
    p_order_id: s.order_id,
    p_status: s.status,
    p_transaction_id: s.transaction_id,
    p_amount: s.amount,
    p_method: s.method,
    p_paid_at: s.paid_at,
    p_sandbox: isSandbox(),
  });
}

export const openOrders = () => rpc<string[]>("gateway_open_orders", { p_sandbox: isSandbox() });
