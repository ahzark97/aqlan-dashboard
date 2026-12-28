import type { Config } from "@netlify/functions";

// Every night at 01:30 WIB: asks the Supabase Edge Function doc-purge to
// delete former tenants' ID photos that are due (3 months after move-out).
// It only counts until the switch in migration 0076 is on.
// Scheduled functions only run on the published (production) deploy; use
// "Run now" in Netlify → Functions to try it by hand.
export default async () => {
  const secret = Netlify.env.get("ALERT_SECRET");
  const base = Netlify.env.get("NEXT_PUBLIC_SUPABASE_URL");
  if (!secret || !base) {
    console.error("doc-purge: ALERT_SECRET or the Supabase URL is missing");
    return;
  }
  const res = await fetch(new URL("/functions/v1/doc-purge", base), {
    method: "POST",
    headers: { "x-alert-secret": secret },
  });
  // Numbers only (no names), so this is safe to log.
  const line = `doc-purge: ${res.status} ${await res.text()}`;
  if (res.ok) console.log(line);
  else console.error(line);
};

export const config: Config = {
  schedule: "30 18 * * *", // UTC, so 01:30 WIB
};
