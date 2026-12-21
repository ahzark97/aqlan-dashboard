import type { Config, Context } from "@netlify/functions";

// Slice 9 on Netlify: every day at 07:00 WIB (00:00 UTC; Jakarta has no
// daylight saving) call the app's /api/alerts/daily route, which builds and
// sends the late-rent email. The route checks CRON_SECRET, claims the day so
// it never sends twice, and does nothing when nothing is late.
// Scheduled functions only run on the published (production) deploy; use
// "Run now" in Netlify → Functions to try it by hand.
export default async (req: Request, context: Context) => {
  const secret = Netlify.env.get("CRON_SECRET");
  const base = context.site?.url || Netlify.env.get("URL") || Netlify.env.get("APP_URL");
  if (!secret || !base) {
    console.error("daily-alert: CRON_SECRET or the site URL is missing");
    return;
  }
  const res = await fetch(new URL("/api/alerts/daily", base), {
    headers: { Authorization: `Bearer ${secret}` },
  });
  // The route answers with counts only (no names), so this is safe to log.
  console.log("daily-alert:", res.status, await res.text());
};

export const config: Config = {
  schedule: "0 0 * * *", // 07:00 WIB = 00:00 UTC
};
