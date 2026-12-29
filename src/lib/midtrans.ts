import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// Midtrans (docs/PAYMENT-GATEWAY-PLAN.md). Test mode unless
// MIDTRANS_PRODUCTION is exactly "true". The server key is a secret: only
// read here, never sent to the browser.

export type OrderStatus = "pending" | "settlement" | "expire" | "cancel" | "deny" | "failure" | "refund";
export type MidtransStatus = {
  order_id: string;
  status: OrderStatus;
  transaction_id: string | null;
  amount: number;
  method: string;
  paid_at: string | null;
};

export const isSandbox = () => process.env.MIDTRANS_PRODUCTION !== "true";

function hosts() {
  // A stand-in Midtrans on this computer, for tests. Any other address is ignored.
  const fake = process.env.MIDTRANS_TEST_URL;
  if (fake && isSandbox() && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(fake)) return { snap: fake, api: fake };
  return isSandbox()
    ? { snap: "https://app.sandbox.midtrans.com", api: "https://api.sandbox.midtrans.com" }
    : { snap: "https://app.midtrans.com", api: "https://api.midtrans.com" };
}

function serverKey(): string {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_SERVER_KEY belum diisi.");
  return key;
}

// What the browser needs to open Midtrans' payment window on our own page.
// The client key is public by design, unlike the server key.
export type SnapConfig = { src: string; clientKey: string };
export const snapConfig = (): SnapConfig => ({ src: `${hosts().snap}/snap/snap.js`, clientKey: process.env.MIDTRANS_CLIENT_KEY ?? "" });

// The window is opened with a token, which is also the end of the address
// Midtrans gives us.
export function snapToken(url: string): string {
  const token = url.split(/[?#]/)[0].split("/").pop() ?? "";
  if (!/^[\w-]{8,100}$/.test(token)) throw new Error("Midtrans: token pembayaran tidak terbaca");
  return token;
}

function call(url: string, init?: RequestInit) {
  return fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(serverKey() + ":").toString("base64")}`,
    },
  });
}

// A virtual account costs a flat Rp4,000 + VAT, QRIS 0.7% and GoPay 2%
// (midtrans.com/id/biaya, 2026-12-23). On a Rp49,000 plan a virtual account
// would take 9%, so small amounts get QRIS and GoPay only.
const BANKS = ["bca_va", "bni_va", "bri_va", "echannel", "permata_va", "cimb_va"];
const QRIS_UP_TO = 500_000; // a year of Pro (Rp590,000) is paid by bank, a month by QRIS

// Prepares a payment at Midtrans, valid for 24 hours. Only the order, the
// amount and the plan's name are sent: no name, phone or email of the owner.
export async function createPayment(o: { order_id: string; amount: number; item: string; finish: string }): Promise<string> {
  const res = await call(`${hosts().snap}/snap/v1/transactions`, {
    method: "POST",
    body: JSON.stringify({
      transaction_details: { order_id: o.order_id, gross_amount: o.amount },
      item_details: [{ id: "paket", price: o.amount, quantity: 1, name: o.item.slice(0, 50) }],
      enabled_payments: o.amount <= QRIS_UP_TO ? ["other_qris", "gopay"] : BANKS,
      expiry: { unit: "hours", duration: 24 },
      page_expiry: { unit: "hours", duration: 24 },
      callbacks: { finish: o.finish },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { redirect_url?: string; error_messages?: string[] };
  if (!res.ok || !body.redirect_url) throw new Error(`Midtrans ${res.status}: ${body.error_messages?.join("; ") ?? "tanpa keterangan"}`);
  return body.redirect_url;
}

// Midtrans' own answer about one payment. Null = the owner opened the page
// but hasn't chosen how to pay yet (Midtrans answers 404 then).
export async function getStatus(orderId: string): Promise<MidtransStatus | null> {
  const res = await call(`${hosts().api}/v2/${encodeURIComponent(orderId)}/status`);
  const b = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.status === 404 || b?.status_code === "404") return null;
  if (!res.ok || !b || b.order_id !== orderId) throw new Error(`Midtrans status ${res.status}`);
  const status = toStatus(String(b.transaction_status ?? ""), String(b.fraud_status ?? "accept"));
  if (!status) throw new Error(`Midtrans: status tidak dikenal (${b.transaction_status})`);
  const amount = Number(b.gross_amount);
  if (!Number.isFinite(amount) || b.currency !== "IDR") throw new Error("Midtrans: jumlah tidak terbaca");
  return {
    order_id: orderId,
    status,
    transaction_id: typeof b.transaction_id === "string" ? b.transaction_id : null,
    amount: Math.round(amount),
    method: methodLabel(b),
    // "2026-12-23 14:06:48" is Jakarta time.
    paid_at: typeof b.settlement_time === "string" ? b.settlement_time.replace(" ", "T") + "+07:00" : null,
  };
}

// Closes a payment that is no longer right (another plan was
// chosen). Failing is fine: if it's paid anyway, it still counts.
export async function closePayment(orderId: string): Promise<void> {
  await call(`${hosts().api}/v2/${encodeURIComponent(orderId)}/expire`, { method: "POST" }).catch(() => {});
}

function toStatus(s: string, fraud: string): OrderStatus | null {
  if (s === "settlement") return fraud === "accept" ? "settlement" : "pending";
  if (s === "capture" || s === "authorize") return "pending";
  if (s === "refund" || s === "partial_refund" || s === "chargeback" || s === "partial_chargeback") return "refund";
  return s === "pending" || s === "expire" || s === "cancel" || s === "deny" || s === "failure" ? s : null;
}

function methodLabel(b: Record<string, unknown>): string {
  const type = String(b.payment_type ?? "");
  if (type === "bank_transfer") {
    const va = (b.va_numbers as { bank?: string }[] | undefined)?.[0]?.bank;
    return `${(va ?? (b.permata_va_number ? "Permata" : "Bank")).toUpperCase()} VA`;
  }
  if (type === "echannel") return "Mandiri";
  if (type === "qris") return "QRIS";
  if (type === "gopay") return "GoPay";
  return type || "Online";
}

// Every message from Midtrans is signed:
// SHA512(order_id + status_code + gross_amount + Signature Secret Key).
// Since 28 October 2026 that is its own key; accounts from before then have
// one that equals the server key, so that is the fallback.
export function signatureOk(b: Record<string, unknown>): boolean {
  const given = typeof b.signature_key === "string" ? b.signature_key : "";
  const key = process.env.MIDTRANS_SIGNATURE_KEY || serverKey();
  const want = createHash("sha512").update(`${b.order_id}${b.status_code}${b.gross_amount}${key}`).digest("hex");
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want));
}
