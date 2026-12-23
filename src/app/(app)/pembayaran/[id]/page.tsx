import { NoAccessPage } from "@/components/no-access";
import { getT, titled } from "@/lib/i18n";
import { word } from "@/lib/i18n-shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser, isOwner as viewerIsOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import {
  INVOICE_COLUMNS,
  invoiceTitle,
  receiptText,
  reminderText,
  toInvoice,
  todayJakarta,
  waLink,
} from "@/lib/invoices";
import { PaymentForm, VoidPayment } from "./payment-form";
import { WaiveFee } from "../late-fee-buttons";
import { RoomBadge, SummaryStrip, WhatsAppIcon, buttonQuiet } from "@/components/ledger";
import { CopyButton } from "@/components/copy-button";
import { listPayouts, payoutLine } from "@/lib/payout";
import { bodyOf, loadTemplates } from "@/lib/templates";
import { methodName } from "@/lib/pay-methods";
import { gatewayReady, payCode, withPayUrl } from "@/lib/gateway";
import { Celebrate } from "@/components/celebrate";

export const generateMetadata = () => titled("Tagihan", "Bill");

const UUID = /^[0-9a-f-]{36}$/i;

export default async function InvoicePage({ params, searchParams }: PageProps<"/pembayaran/[id]">) {
  if (!(await viewerIsOwner())) return <NoAccessPage title={["Tagihan", "Bill"]} />;
  const { id } = await params;
  const { dicatat } = await searchParams;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { t: tr, lang } = await getT();
  const [{ data: row }, { data: payments }, { data: settings }, user, payouts, templates] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("payments")
      .select("id, amount, paid_on, method, method_label, payer_name, proof_path, recorded_at, voided_at, void_reason")
      .eq("invoice_id", id)
      .order("recorded_at"),
    supabase.from("property_settings").select("property_name, bank_name, bank_account_number, bank_account_holder, booking_dp_amount").maybeSingle(),
    getCurrentUser(),
    listPayouts(supabase),
    loadTemplates(supabase),
  ]);
  if (!row) notFound();
  const inv = withPayUrl(toInvoice(row));
  const isOwner = user.profile?.role === "owner";
  const open = inv.status === "unpaid" || inv.status === "partial";

  // DP shortcut on a booking's first-month bill that has no payment yet.
  const mayTakeDp = open && inv.kind === "rent" && inv.period_index === 1 && inv.paid_amount === 0;
  const proofPaths = (payments ?? []).map((p) => p.proof_path).filter((p): p is string => Boolean(p));
  const [{ data: stay }, { data: links }] = await Promise.all([
    mayTakeDp ? supabase.from("tenancies").select("status").eq("id", inv.tenancy_id).maybeSingle() : { data: null },
    // Short-lived links to the private proof files.
    proofPaths.length ? supabase.storage.from("payment-proofs").createSignedUrls(proofPaths, 300) : { data: null },
  ]);
  const dpAmount = stay?.status === "booked" && settings?.booking_dp_amount ? Number(settings.booking_dp_amount) : null;
  const signed = links ?? [];
  const proofUrl = (path: string | null) => (path ? signed.find((s) => s.path === path)?.signedUrl : undefined);

  const justSaved = typeof dicatat === "string" ? payments?.find((p) => p.id === dicatat && !p.voided_at) : undefined;
  const nextDue = inv.kind === "rent" && inv.period_end ? addDay(inv.period_end) : null;
  const bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
    kos: settings?.property_name ?? null,
    extra: payouts.map(payoutLine),
    templates,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pembayaran" className="inline-flex min-h-11 items-center text-sm font-medium text-emerald-700 hover:underline">
          ← {tr("Semua tagihan", "All bills")}
        </Link>
        <div className="mt-1 flex items-center gap-3">
          <RoomBadge code={inv.room_code} />
          <div className="min-w-0">
            <h1 className="truncate text-2xl sm:text-3xl">{inv.tenant_name}</h1>
            <p className="text-stone-600">{invoiceTitle(inv, lang)}</p>
          </div>
        </div>
      </div>

      {justSaved && inv.status === "paid" && <Celebrate onceKey={`paid-${justSaved.id}`} />}
      {justSaved && (
        <div role="status" className="space-y-3 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <p className="font-semibold text-emerald-900">
            {tr(`Pembayaran ${rupiah(Number(justSaved.amount))} tercatat.`, `Payment of ${rupiah(Number(justSaved.amount))} recorded.`)}{" "}
            {inv.status === "paid"
              ? tr("Tagihan ini lunas.", "This bill is paid.")
              : tr(`Sisa ${rupiah(inv.remaining)}.`, `${rupiah(inv.remaining)} left.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton
              label={tr("Salin pesan untuk grup", "Copy message for the group")}
              text={receiptText(inv, { amount: Number(justSaved.amount), paid_on: justSaved.paid_on }, nextDue, bodyOf("kwitansi", bank.templates), bank.kos ?? "kos")}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover"
            />
            <a
              href={waLink(receiptText(inv, { amount: Number(justSaved.amount), paid_on: justSaved.paid_on }, nextDue, bodyOf("kwitansi", bank.templates), bank.kos ?? "kos"))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-[#1f7a4d] ring-1 ring-stone-300 hover:bg-stone-50"
            >
              {tr("Buka WhatsApp", "Open WhatsApp")}
            </a>
            <Link href="/pembayaran" className="inline-flex min-h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50">
              {tr("Kembali ke tagihan", "Back to bills")}
            </Link>
          </div>
          <p className="text-xs text-emerald-900/80">
            {tr(
              "Salin lalu paste di grup keluarga, atau buka WhatsApp dengan pesan yang sudah terisi.",
              "Copy and paste it in the family group, or open WhatsApp with the message filled in. The message is in Indonesian.",
            )}
          </p>
        </div>
      )}

      <div className="space-y-3">
        <SummaryStrip
          heading={
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
              <span className={"font-semibold " + (inv.status_label === "Terlambat" ? "text-red-700" : "text-stone-900")}>
                {word(inv.status_label, lang)}
                {inv.days_late > 0 && tr(` ${inv.days_late} hari`, ` ${inv.days_late} day${inv.days_late === 1 ? "" : "s"}`)}
              </span>
              <span>
                {tr("Jatuh tempo", "Due")} {formatDate(inv.due_date, lang)}
              </span>
            </p>
          }
          figures={[
            { label: tr("Tagihan", "Bill"), value: rupiah(inv.amount) },
            { label: tr("Sudah dibayar", "Paid"), value: rupiah(inv.paid_amount) },
            { label: tr("Sisa", "Left"), value: rupiah(inv.remaining), tone: inv.remaining > 0 ? "good" : "plain" },
          ]}
        />
        {inv.discount_amount > 0 && inv.base_amount && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">
            {tr("Sewa", "Rent")} {rupiah(inv.base_amount)} · {inv.discount_label ?? tr("Potongan", "Discount")} −{rupiah(inv.discount_amount)}
          </p>
        )}
        {inv.fees_amount > 0 && (
          <p className="rounded-xl bg-cat-water px-3 py-2 text-sm text-cat-water-ink ring-1 ring-stone-200">
            {tr("Sewa", "Rent")} {rupiah(inv.amount - inv.fees_amount)} + {inv.fees_label ?? tr("biaya bulanan", "monthly fees")}
          </p>
        )}
        {isOwner && inv.kind === "late_fee" && inv.status === "unpaid" && inv.paid_amount === 0 && <WaiveFee feeId={inv.id} />}
        {open && (
          <a href={waLink(reminderText(inv, bank), inv.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>
            <WhatsAppIcon />
            {tr("Ingatkan via WA", "Remind on WhatsApp")} ({formatWhatsapp(inv.whatsapp)})
          </a>
        )}
        {open && gatewayReady() && (
          <a href={`/bayar/${payCode(inv.id)}`} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>
            {inv.pay_url ? tr("Lihat halaman bayar", "See the payment page") : tr("Coba halaman bayar (uji coba)", "Try the payment page (test)")}
          </a>
        )}
      </div>

      {open && (
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-lg">{tr("Tandai lunas", "Mark paid")}</h2>
            <p className="mt-1 text-sm text-stone-600">
              {tr(
                "Catat setelah transfer benar-benar masuk ke rekening. Bayar sebagian juga bisa; sisanya tetap tertagih.",
                "Record it once the transfer has actually reached the account. Part payments work too; the rest stays billed.",
              )}
            </p>
          </div>
          <PaymentForm invoiceId={inv.id} remaining={inv.remaining} today={todayJakarta()} dpAmount={dpAmount} />
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg">{tr("Pembayaran", "Payments")}</h2>
        {!payments?.length ? (
          <p className="text-sm text-stone-600">{tr("Belum ada pembayaran untuk tagihan ini.", "No payments for this bill yet.")}</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {payments.map((p) => {
              const url = proofUrl(p.proof_path);
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0">
                    <p className={"font-semibold tabular-nums " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                      {rupiah(Number(p.amount))}
                    </p>
                    <p className="text-sm text-stone-600">
                      {methodName(p.method, p.method_label, tr)} {formatDate(p.paid_on, lang)}
                      {p.payer_name && tr(` · dari ${p.payer_name}`, ` · from ${p.payer_name}`)}
                    </p>
                    {p.voided_at && <p className="text-sm text-red-700">
                        {tr("Dibatalkan", "Voided")}: {p.void_reason}
                      </p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 hover:underline">
                        {tr("Lihat bukti", "View proof")}
                      </a>
                    )}
                    {isOwner && !p.voided_at && <VoidPayment invoiceId={inv.id} paymentId={p.id} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {proofPaths.length > 0 && <p className="text-xs text-stone-600">{tr("Tautan bukti berlaku 5 menit. Muat ulang halaman untuk membuka lagi.", "Proof links last 5 minutes. Reload the page to open them again.")}</p>}
      </section>
    </div>
  );
}

function addDay(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
