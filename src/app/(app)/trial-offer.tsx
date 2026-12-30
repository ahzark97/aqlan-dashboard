import { getCurrentUser } from "@/lib/auth";
import { monthTotals } from "@/lib/finance";
import { rupiah } from "@/lib/format";
import { gatewayReady } from "@/lib/gateway";
import { getT } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import { todayJakarta } from "@/lib/invoices";
import { isSandbox } from "@/lib/midtrans";
import { trialDaysLeft } from "@/lib/plan";
import { PLANS } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { TRIAL_OFFER } from "@/lib/tips";
import { TrialPopup } from "./trial-popup";

// The last three days of a trial, once: what Kozin already does for this kos,
// and what going on costs. Only when owners can really pay, so never while
// Midtrans is in test mode.
export async function TrialOffer() {
  const { plan, profile } = await getCurrentUser();
  const today = todayJakarta(), left = trialDaysLeft(plan, today);
  if (profile?.role !== "owner" || !plan || plan.waiting || plan.closing_on || left === null || left > 3 || !gatewayReady() || isSandbox()) return null;
  const offer = PLANS.find((p) => p.id === plan.plan);
  if (!offer?.price || !offer.yearly || offer.soon) return null;
  const supabase = await createClient(), month = today.slice(0, 8) + "01";
  const count = { count: "exact" as const, head: true };
  const [{ data: seen, error }, { t, lang }, tenants, bills, payments, tasks, totals] = await Promise.all([
    supabase.from("user_preferences").select("tips_seen").maybeSingle(),
    getT(),
    supabase.from("tenancies").select("id", count).eq("status", "active"),
    supabase.from("invoices").select("id", count).eq("kind", "rent").neq("status", "void"),
    supabase.from("payments").select("id", count).is("voided_at", null).neq("method", "deposit"),
    supabase.from("tasks").select("id", count).eq("status", "done"),
    monthTotals(supabase, month, month),
  ]);
  if (error || ((seen?.tips_seen as string[] | undefined) ?? []).includes(TRIAL_OFFER)) return null;
  // Profit is only worth showing once both sides are filled in.
  const m = totals[0], net = m && m.income > 0 && m.bills + m.repairs > 0 && m.net > 0 ? m.net : null;
  const monthName = new Intl.DateTimeFormat(locale(lang), { month: "long", timeZone: "UTC" }).format(new Date(month + "T00:00:00Z"));
  const facts = [
    [tenants.count, t("penghuni", "tenants")],
    [bills.count, t("tagihan sewa", "rent bills")],
    [payments.count, t("pembayaran", "payments")],
    [tasks.count, t("tugas selesai", "tasks done")],
  ].filter((x): x is [number, string] => Boolean(x[0])).slice(0, 3).map(([n, label]) => ({ n: String(n), label }));
  return (
    <TrialPopup
      left={left} name={offer.name} facts={facts} net={net === null ? null : { amount: rupiah(net), month: monthName }}
      price={rupiah(offer.price)} perDay={rupiah(Math.round(offer.price / 30 / 100) * 100)} yearly={rupiah(offer.yearly)} saves={rupiah(offer.price * 12 - offer.yearly)}
    />
  );
}
