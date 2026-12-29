import type { Config } from "@netlify/functions";

// Every night at 02:00 WIB: asks the Supabase Edge Function close-account to
// delete accounts whose 14 days are over.
// It only counts until the switch in migration 0091 is on.
// Scheduled functions only run on the published (production) deploy; use
// "Run now" in Netlify → Functions to try it by hand.
export default async () => {
  const secret = Netlify.env.get("ALERT_SECRET");
  const base = Netlify.env.get("NEXT_PUBLIC_SUPABASE_URL");
  if (!secret || !base) {
    console.error("close-account: ALERT_SECRET or the Supabase URL is missing");
    return;
  }
  const res = await fetch(new URL("/functions/v1/close-account", base), {
    method: "POST",
    headers: { "x-alert-secret": secret },
  });
  // Numbers only (no names), so this is safe to log.
  const line = `close-account: ${res.status} ${await res.text()}`;
  if (res.ok) console.log(line);
  else console.error(line);
};

export const config: Config = {
  schedule: "0 19 * * *", // UTC, so 02:00 WIB
};
