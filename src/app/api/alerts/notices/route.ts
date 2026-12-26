import { sendNotices } from "@/lib/notices";

// Hourly, from netlify/functions/daily-alert.mts: plan endings, plus any
// payment or staff email that didn't go out right away.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const r = await sendNotices();
  return Response.json(r, { status: r.failed ? 502 : 200 });
}
