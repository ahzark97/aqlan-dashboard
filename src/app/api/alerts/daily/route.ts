import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { renderAlert, sendEmail, type Digest } from "@/lib/alerts";

type Claim = Digest & { claimed: boolean; not_now?: boolean };

// A safety stop per run, well above today's number of kos. Each email takes
// about a second; past ~20 kos sharing one hour this needs a queue.
const MAX_PER_RUN = 100;

// Slice 9: called every hour by the Netlify scheduled function
// netlify/functions/daily-alert.mts, which sends "Authorization: Bearer
// <CRON_SECRET>". daily_alert_claim() checks ALERT_SECRET and hands over one
// kos at a time whose hour it is, each kos once a day. ?dry=1 shows what the
// first kos would get, sends nothing.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const alertSecret = process.env.ALERT_SECRET;
  if (!alertSecret) return Response.json({ error: "ALERT_SECRET belum diisi." }, { status: 503 });

  const dry = new URL(request.url).searchParams.get("dry") === "1";
  // No user session here: the publishable key plus the alert password.
  const supabase = createClient(supabaseUrl(), supabaseKey(), { auth: { persistSession: false } });
  const claim = async (): Promise<Claim | null> => {
    const { data, error } = await supabase.rpc("daily_alert_claim", { p_secret: alertSecret, p_dry: dry });
    if (error || !data) console.error("daily alert: claim failed", error?.message);
    return error ? null : (data as Claim);
  };
  const done = (d: Claim, recipients: number, items: number, error: string | null) =>
    supabase.rpc("daily_alert_done", { p_secret: alertSecret, p_recipients: recipients, p_items: items, p_error: error, p_property: d.property });

  if (dry) {
    const d = await claim();
    if (!d) return Response.json({ error: "Gagal membaca data." }, { status: 500 });
    const mail = renderAlert(d, { appUrl: process.env.APP_URL });
    return Response.json({ dry: true, recipients: d.emails.length, rent: d.rent.length, bills: d.bills.length, subject: mail.subject });
  }

  let sent = 0;
  let quiet = 0;
  // Released only at the end, otherwise the same kos would be claimed again.
  const failed: { d: Claim; items: number; error: string }[] = [];
  let broken = false;
  for (let i = 0; i < MAX_PER_RUN; i++) {
    const d = await claim();
    if (!d) broken = true;
    if (!d || d.not_now || !d.claimed) break;
    const mail = renderAlert(d, { appUrl: process.env.APP_URL });
    // Nothing late, or nobody to tell: record the day and stay quiet.
    if (mail.count === 0 || d.emails.length === 0) {
      await done(d, 0, mail.count, null);
      quiet++;
      continue;
    }
    const error = await sendEmail(d.emails, mail);
    if (error) {
      console.error("daily alert: send failed", error);
      failed.push({ d, items: mail.count, error });
    } else {
      await done(d, d.emails.length, mail.count, null);
      sent++;
    }
  }
  for (const f of failed) await done(f.d, 0, f.items, f.error);
  return Response.json({ sent, quiet, failed: failed.length }, { status: broken ? 500 : failed.length ? 502 : 200 });
}
