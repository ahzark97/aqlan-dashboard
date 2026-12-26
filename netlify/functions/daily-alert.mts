import type { Config, Context } from "@netlify/functions";

// Slice 9 on Netlify: every hour, call the app's /api/alerts/daily route.
// The database sends only at the owner's chosen hour (Pengaturan → Email,
// default 07:00 WIB) and claims the day so it never sends twice; the other
// 23 calls return "not now" without building anything.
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
  // Also catch subscription payments whose message from Midtrans got lost.
  const sync = await fetch(new URL("/api/midtrans/sync", base), {
    headers: { Authorization: `Bearer ${secret}` },
  });
  console.log("midtrans-sync:", sync.status, await sync.text());
  // Plan endings, and payment or staff emails that didn't go out right away.
  const notices = await fetch(new URL("/api/alerts/notices", base), {
    headers: { Authorization: `Bearer ${secret}` },
  });
  console.log("notices:", notices.status, await notices.text());
};

export const config: Config = {
  schedule: "0 * * * *", // every hour; the owner's hour is checked in the database
};
