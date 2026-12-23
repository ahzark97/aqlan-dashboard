import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { renderAlert, sendEmail, type Digest } from "@/lib/alerts";

// Slice 9: called every hour by the Netlify scheduled function
// netlify/functions/daily-alert.mts (sends at the owner's hour), which sends
// "Authorization: Bearer <CRON_SECRET>". The data comes from
// daily_alert_claim(), which checks ALERT_SECRET and claims the day so the
// email never goes out twice. ?dry=1 shows what would be sent, sends nothing.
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
  const { data, error } = await supabase.rpc("daily_alert_claim", { p_secret: alertSecret, p_dry: dry });
  if (error || !data) {
    console.error("daily alert: claim failed", error?.message);
    return Response.json({ error: "Gagal membaca data." }, { status: 500 });
  }
  // Not the owner's chosen hour yet (the job runs every hour).
  if ((data as { not_now?: boolean }).not_now) return Response.json({ skipped: "not this hour" });
  const digest = data as Digest & { claimed: boolean };
  const mail = renderAlert(digest, { appUrl: process.env.APP_URL });

  if (dry) {
    return Response.json({ dry: true, recipients: digest.emails.length, rent: digest.rent.length, bills: digest.bills.length, subject: mail.subject });
  }
  if (!digest.claimed) return Response.json({ skipped: "already sent today" });

  const done = (recipients: number, error: string | null) =>
    supabase.rpc("daily_alert_done", { p_secret: alertSecret, p_recipients: recipients, p_items: mail.count, p_error: error });

  // Nothing late, or nobody to tell: record the day and stay quiet.
  if (mail.count === 0 || digest.emails.length === 0) {
    await done(0, null);
    return Response.json({ sent: false, reason: mail.count === 0 ? "nothing late" : "no recipients" });
  }

  const sendError = await sendEmail(digest.emails, mail);
  await done(sendError ? 0 : digest.emails.length, sendError);
  if (sendError) {
    console.error("daily alert: send failed", sendError);
    return Response.json({ error: sendError }, { status: 502 });
  }
  return Response.json({ sent: true, recipients: digest.emails.length, items: mail.count });
}
