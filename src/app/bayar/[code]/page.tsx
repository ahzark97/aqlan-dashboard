import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { CircleCheck, Clock, FileX2 } from "lucide-react";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { formatDate, rupiah } from "@/lib/format";
import { invoiceFromCode, loadBill, syncOrder, type PayBill } from "@/lib/gateway";
import { getT, titled } from "@/lib/i18n";
import type { Lang, T } from "@/lib/i18n-shared";
import { invoiceTitle } from "@/lib/invoices";
import { isSandbox } from "@/lib/midtrans";
import { PayButton } from "./pay-button";

// Private links: never in search results, never passed on as a referrer.
export const generateMetadata = async () => ({
  ...(await titled("Bayar tagihan", "Pay a bill")),
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
});

export default function PayPage({ params }: PageProps<"/bayar/[code]">) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: { params: PageProps<"/bayar/[code]">["params"] }) {
  await connection();
  const [{ code }, { t, lang }] = await Promise.all([params, getT()]);
  let bill: PayBill | null = null;
  let failed = false;
  const id = invoiceFromCode(code);
  if (id) {
    try {
      bill = await loadBill(id);
      // Back from Midtrans, or a message got lost: ask before showing.
      if (bill?.order && (bill.order.status === "new" || bill.order.status === "pending")) {
        const result = await syncOrder(bill.order.order_id).catch(() => "unknown");
        if (result !== "unknown") bill = await loadBill(id);
      }
    } catch (e) {
      failed = true;
      console.error("pay page failed:", e instanceof Error ? e.message : "unknown");
    }
  }

  return (
    <LangProvider lang={lang}>
      <main className="flex min-h-full flex-1 flex-col items-center bg-chrome px-4 py-8 sm:justify-center">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between gap-4">
            <Logo tone="light" />
            <LangSwitch />
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-2xl shadow-black/25 sm:p-7">
            {bill ? (
              <Bill bill={bill} code={code} t={t} lang={lang} />
            ) : (
              <Notice icon={<FileX2 className="h-9 w-9 text-stone-500" aria-hidden="true" />} title={failed ? t("Tagihan belum bisa dibuka", "The bill can't be opened") : t("Tautan tidak berlaku", "This link isn't valid")}>
                {failed
                  ? t("Muat ulang halaman ini sebentar lagi.", "Reload this page in a moment.")
                  : t("Minta tautan baru ke pemilik kos.", "Ask the kos owner for a new link.")}
              </Notice>
            )}
          </div>
          <p className="mt-5 text-center text-xs text-chrome-ink/70">
            {t("Pembayaran diproses oleh Midtrans. Kozin tidak menyimpan data kartu atau rekening Anda.", "Payments are processed by Midtrans. Kozin doesn't store your card or bank details.")}
          </p>
        </div>
      </main>
    </LangProvider>
  );
}

function Bill({ bill, code, t, lang }: { bill: PayBill; code: string; t: T; lang: Lang }) {
  const o = bill.order;
  const open = bill.status === "unpaid" || bill.status === "partial";
  const settled = o?.status === "settlement";
  const testPaid = settled && o.sandbox;
  // Paid online, but the owner has to sort it out: never ask for money again.
  const checking = o?.checking ? o : null;

  const head = (
    <>
      <p className="text-sm text-stone-600">{bill.kos}</p>
      <h1 className="mt-1 font-display text-xl font-extrabold text-stone-900">{invoiceTitle(bill, lang)}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {t("Kamar", "Room")} {bill.room} · {bill.tenant}
      </p>
    </>
  );

  if (bill.status === "paid" && !checking) {
    return (
      <>
        <Notice icon={<CircleCheck className="h-10 w-10 text-emerald-700" aria-hidden="true" />} title={t("Lunas. Terima kasih!", "Paid. Thank you!")} />
        <div className="mt-5 border-t border-stone-200 pt-5">
          {head}
          <Rows
            rows={[
              [t("Jumlah", "Amount"), rupiah(bill.amount)],
              ...(settled && o.booked && o.paid_at ? ([[t("Dibayar", "Paid"), `${paidAt(o.paid_at, lang)}${o.method ? `, ${o.method}` : ""}`], [t("Nomor", "Reference"), o.order_id]] as [string, string][]) : []),
            ]}
          />
        </div>
      </>
    );
  }
  if (bill.status === "void" || !open) {
    return checking ? <Checking t={t} orderId={checking.order_id} /> : <Notice icon={<FileX2 className="h-9 w-9 text-stone-500" aria-hidden="true" />} title={t("Tagihan ini dibatalkan", "This bill was cancelled")}>{t("Tidak ada yang perlu dibayar.", "There is nothing to pay.")}</Notice>;
  }
  if (checking) return <Checking t={t} orderId={checking.order_id} />;

  return (
    <>
      {isSandbox() && (
        <p role="note" className="mb-4 rounded-lg bg-gold-50 px-3 py-2 text-sm font-medium text-gold-700">
          {testPaid
            ? t(`Uji coba berhasil${o.method ? ` lewat ${o.method}` : ""}. Tagihan asli tidak berubah.`, `Test payment worked${o.method ? ` with ${o.method}` : ""}. The real bill is unchanged.`)
            : t("Mode uji coba: tidak ada uang sungguhan, dan tagihan asli tidak berubah.", "Test mode: no real money, and the real bill won't change.")}
        </p>
      )}
      {head}
      <p className="mt-5 text-sm text-stone-600">{t("Yang harus dibayar", "To pay")}</p>
      <p className="font-display text-3xl font-semibold tabular-nums text-stone-900">{rupiah(bill.remaining)}</p>
      <p className="mt-1 text-sm text-stone-600">
        {t("Jatuh tempo", "Due")} {formatDate(bill.due_date, lang)}
        {bill.remaining < bill.amount && ` · ${t("sisa dari", "left of")} ${rupiah(bill.amount)}`}
      </p>
      {o?.status === "pending" && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-700">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t("Menunggu pembayaran Anda. Sudah bayar? Muat ulang halaman ini.", "Waiting for your payment. Already paid? Reload this page.")}
        </p>
      )}
      <div className="mt-6">
        <PayButton code={code} label={o?.status === "pending" ? t("Lanjutkan pembayaran", "Continue payment") : t("Bayar sekarang", "Pay now")} />
      </div>
      <p className="mt-3 text-sm text-stone-600">{t("Tagihan otomatis lunas setelah pembayaran masuk. Tidak perlu kirim bukti.", "The bill is marked paid automatically once your payment arrives. No receipt needed.")}</p>
    </>
  );
}

function Checking({ t, orderId }: { t: T; orderId: string }) {
  return (
    <Notice icon={<Clock className="h-9 w-9 text-gold-700" aria-hidden="true" />} title={t("Pembayaran Anda diterima", "We received your payment")}>
      {t(`Pemilik kos sedang mencocokkannya. Jangan bayar lagi. Nomor: ${orderId}`, `The kos owner is matching it to your bill. Please don't pay again. Reference: ${orderId}`)}
    </Notice>
  );
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center text-center">
      {icon}
      <p className="mt-3 text-lg font-bold text-stone-900">{title}</p>
      {children && <p className="mt-1 break-words text-sm text-stone-600">{children}</p>}
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-4 space-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-stone-600">{k}</dt>
          <dd className="min-w-0 break-all text-right font-medium tabular-nums text-stone-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function paidAt(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
}
