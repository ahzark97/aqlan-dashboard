import { after } from "next/server";
import { gatewayReady, syncOrder } from "@/lib/gateway";
import { signatureOk } from "@/lib/midtrans";
import { sendNotices } from "@/lib/notices";

// Midtrans calls this after every change to a payment. The message is only a
// nudge: once its signature is right, the real status is asked from Midtrans
// itself and booked at most once (subscription_settle). Set this address in
// Midtrans → Settings → Configuration → Payment Notification URL.
export async function POST(request: Request) {
  if (!gatewayReady()) return Response.json({ error: "not set up" }, { status: 503 });
  const text = await request.text();
  let body: Record<string, unknown>;
  try {
    if (text.length > 20_000) throw new Error("too long");
    body = JSON.parse(text);
    if (typeof body?.order_id !== "string") throw new Error("no order");
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  if (!signatureOk(body)) return Response.json({ error: "bad signature" }, { status: 403 });

  try {
    const result = await syncOrder(body.order_id as string);
    // The receipt email; the hourly run sends it if this one fails.
    if (result === "paid") after(() => sendNotices().catch((e) => console.error("notices:", e)));
    return Response.json({ result });
  } catch (e) {
    // 503 makes Midtrans try again later; the hourly check is the backup.
    console.error("midtrans notification failed:", e instanceof Error ? e.message : "unknown");
    return Response.json({ error: "try again" }, { status: 503 });
  }
}
