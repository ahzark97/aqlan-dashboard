import { gatewayReady, openOrders, syncOrder } from "@/lib/gateway";

// Hourly backup for missed messages, called by netlify/functions/daily-alert.mts:
// asks Midtrans about every payment that is still open.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!gatewayReady()) return Response.json({ skipped: "not set up" });
  const results: Record<string, number> = {};
  const orders = await openOrders();
  // Five at a time, so a long list doesn't flood Midtrans.
  for (let i = 0; i < orders.length; i += 5) {
    const done = await Promise.all(orders.slice(i, i + 5).map((o) => syncOrder(o).catch(() => "failed")));
    for (const r of done) results[r] = (results[r] ?? 0) + 1;
  }
  return Response.json({ checked: orders.length, results });
}
