import { AccountSky } from "@/components/fireflies";
import { PlanName } from "@/components/plan-tag";
import { NoAccessPage } from "@/components/no-access";
import { EmptyState, Panel } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { formatDate, rupiah } from "@/lib/format";
import { gatewayReady, loadSubscription, syncOrder } from "@/lib/gateway";
import { getT, titled } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { isSandbox, snapConfig } from "@/lib/midtrans";
import { PLANS, SITE } from "@/lib/site";
import { GoFree } from "./go-free";
import { PlanPicker } from "./plan-picker";
import { PlanProperties } from "./plan-properties";

export const generateMetadata = () => titled("Langganan", "Subscription");

const planName = (id: string) => PLANS.find((p) => p.id === id)?.name ?? id;
const jakartaDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));

// What the kos owner pays Kozin. Runs inside the layout's AccountGate.
export default async function SubscriptionPage() {
  if (!(await isOwner())) return <NoAccessPage title={["Langganan", "Subscription"]} />;
  const { t, lang } = await getT();
  const ready = gatewayReady();
  let data = await loadSubscription();
  // Back from Midtrans, or a message got lost: ask before showing.
  const open = !ready ? [] : data?.orders.filter((o) => o.sandbox === isSandbox() && (o.status === "new" || o.status === "pending")).slice(0, 3) ?? [];
  if (open.length) {
    const results = await Promise.all(open.map((o) => syncOrder(o.order_id).catch(() => "unknown")));
    if (results.some((r) => r !== "unknown")) data = await loadSubscription();
  }

  const header = <PageHeader pic="calendar" title={t("Langganan", "Subscription")} subtitle={t("Paket Kozin untuk kos Anda dan pembayarannya.", "Your kos's Kozin plan and its payments.")} />;
  if (!data) {
    return (
      <div className="space-y-6">
        {header}
        <p className="slab rounded-2xl bg-white p-5 text-sm text-stone-700">{t("Pembayaran langganan belum dibuka.", "Subscription payments aren't open yet.")}</p>
      </div>
    );
  }

  const { sub } = data;
  const orders = data.orders.filter((o) => o.sandbox === isSandbox());
  const { plan, places } = await getCurrentUser();
  // Several properties, one plan: the main one, and those that follow it.
  const mainId = places.find((p) => p.id === plan?.property)?.follows ?? plan?.property;
  const covered = places.filter((p) => p.role === "owner" && (p.id === mainId || p.follows === mainId));
  const main = covered.find((p) => p.id === mainId)?.name ?? "", others = Math.max(0, covered.length - 1);
  const today = todayJakarta();
  // About the plan that is paid, not the property on screen: that one may be left out of it.
  const trial = !sub.comped && Boolean(sub.trial_until && sub.trial_until >= today);
  const until = trial ? sub.trial_until : (sub.paid_until ?? sub.trial_until);
  const over = Boolean(!sub.comped && sub.plan !== "free" && until && until < today);
  // Free is offered whenever nothing paid would be lost.
  const canGoFree = !sub.comped && sub.plan !== "free" && !(sub.paid_until && sub.paid_until >= today);
  const waiting = orders.find((o) => o.status === "pending");
  const checking = orders.find((o) => o.review_reason && o.status === "settlement");
  const paid = orders.filter((o) => o.status === "settlement" || o.status === "refund");
  const canPay = ready && (isSandbox() || !sub.comped);

  return (
    <div className="relative z-10 space-y-8">
      <AccountSky />
      {header}
      {ready && isSandbox() && (
        <p role="note" className="rounded-2xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">
          {t("Mode uji coba: tidak ada uang sungguhan, dan paket Anda tidak berubah.", "Test mode: no real money, and your plan won't change.")}
        </p>
      )}
      {checking && (
        <p role="status" className="rounded-2xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">
          {t(`Pembayaran Anda diterima dan sedang kami cek. Jangan bayar lagi. Nomor: ${checking.order_id}`, `We received your payment and are checking it. Please don't pay again. Reference: ${checking.order_id}`)}
        </p>
      )}
      {waiting && (
        <p role="status" className="slab rounded-2xl bg-white px-4 py-3 text-sm text-stone-700">
          {t(`Menunggu pembayaran ${planName(waiting.plan)}. Sudah bayar? Muat ulang halaman ini.`, `Waiting for your ${planName(waiting.plan)} payment. Already paid? Reload this page.`)}
        </p>
      )}

      <section aria-labelledby="paket" className="slab rounded-2xl bg-white p-5 sm:p-6">
        <h2 id="paket" className="text-sm text-stone-600">{t("Paket sekarang", "Current plan")}</h2>
        <p className="mt-1 font-display text-2xl font-semibold text-stone-900">
          <PlanName id={sub.plan} name={planName(sub.plan)} />
          {trial && <span className="ml-2 align-middle text-sm font-medium text-stone-600">{t("masa coba", "trial")}</span>}
        </p>
        <p className={"mt-1 text-sm " + (over && !sub.comped ? "text-red-700" : "text-stone-600")}>
          {sub.comped
            ? others
              ? t("Gratis untuk semua properti Anda, tanpa batas waktu.", "Free of charge for all your properties, with no end date.")
              : t("Gratis untuk kos ini, tanpa batas waktu.", "Free of charge for this kos, with no end date.")
            : until
              ? over
                ? t(`Berakhir ${formatDate(until, lang)}. Data tetap bisa dilihat, tetapi belum bisa diubah.`, `Ended ${formatDate(until, lang)}. You can still see your data, but can't change it.`)
                : t(`Aktif sampai ${formatDate(until, lang)}`, `Active until ${formatDate(until, lang)}`)
              : t("Tanpa batas waktu.", "No end date.")}
        </p>
        {canGoFree && <GoFree main={main} others={others} />}
      </section>

      {others > 0 && mainId && <PlanProperties places={covered} main={mainId} all={sub.plan === "juragan"} />}

      <section aria-labelledby="pilih" className="space-y-3">
        <h2 id="pilih" className="text-lg">{t("Pilih paket", "Choose a plan")}</h2>
        <PlanPicker current={sub.plan} canPay={canPay} snap={ready ? snapConfig() : null} main={main} others={others} />
        <p className="text-sm text-stone-600">
          {!ready && !sub.comped ? t("Pembayaran di sini segera dibuka. Mau naik paket sekarang? Tulis ke " + SITE.email + ".", "Paying here opens soon. Want to upgrade now? Write to " + SITE.email + ".") : t(
            "Semua harga dalam Rupiah. Jendela pembayaran Midtrans terbuka di halaman ini: QRIS atau GoPay, atau virtual account bank untuk jumlah besar. Tidak ada tagihan otomatis: Anda memperpanjang sendiri. Sisa hari paket sekarang tidak hilang; kalau ganti paket, dihitung sesuai harganya.",
            "All prices are in Rupiah. Midtrans' payment window opens on this page: QRIS or GoPay, or a bank virtual account for larger amounts. Nothing is charged automatically: you renew yourself. Days left on your plan aren't lost; if you switch plans, they are converted by price.",
          )}
        </p>
      </section>

      <Panel title={t("Riwayat pembayaran", "Payment history")} id="riwayat">
        {paid.length === 0 ? (
          <EmptyState small pic="receipt">{t("Belum ada pembayaran.", "No payments yet.")}</EmptyState>
        ) : (
          <ul className="divide-y divide-stone-100">
            {paid.map((o) => (
              <li key={o.order_id} className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900">
                    {planName(o.plan)}, {o.months === 12 ? t("1 tahun", "1 year") : t("1 bulan", "1 month")}
                  </p>
                  <p className="break-all text-sm text-stone-600">
                    {[o.paid_at && formatDate(jakartaDay(o.paid_at), lang), o.method_label, o.order_id].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-lg font-medium tabular-nums text-stone-900">{rupiah(Number(o.amount))}</p>
                  <p className="text-sm text-stone-600">
                    {o.status === "refund"
                      ? t("Dikembalikan", "Refunded")
                      : o.sandbox
                        ? t("Uji coba", "Test")
                        : o.covers_until
                          ? t(`Sampai ${formatDate(o.covers_until, lang)}`, `Until ${formatDate(o.covers_until, lang)}`)
                          : t("Sedang dicek", "Being checked")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
