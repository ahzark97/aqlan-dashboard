import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import {
  INVOICE_COLUMNS,
  STATUS_CHIP,
  invoiceTitle,
  receiptText,
  reminderText,
  toInvoice,
  todayJakarta,
  waLink,
} from "@/lib/invoices";
import { PaymentForm, VoidPayment } from "./payment-form";
import { CopyButton } from "@/components/copy-button";

export const metadata = { title: "Tagihan · Aqlan Residence" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function InvoicePage({ params, searchParams }: PageProps<"/pembayaran/[id]">) {
  const { id } = await params;
  const { dicatat } = await searchParams;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: row }, { data: payments }, { data: settings }, user] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("payments")
      .select("id, amount, paid_on, payer_name, proof_path, recorded_at, voided_at, void_reason")
      .eq("invoice_id", id)
      .order("recorded_at"),
    supabase.from("property_settings").select("bank_name, bank_account_number, bank_account_holder, booking_dp_amount").maybeSingle(),
    getCurrentUser(),
  ]);
  if (!row) notFound();
  const inv = toInvoice(row);
  const isOwner = user.profile?.role === "owner";
  const open = inv.status === "unpaid" || inv.status === "partial";

  // DP shortcut on a booking's first-month bill that has no payment yet.
  let dpAmount: number | null = null;
  if (open && inv.kind === "rent" && inv.period_index === 1 && inv.paid_amount === 0) {
    const { data: t } = await supabase.from("tenancies").select("status").eq("id", inv.tenancy_id).maybeSingle();
    if (t?.status === "booked" && settings?.booking_dp_amount) dpAmount = Number(settings.booking_dp_amount);
  }

  // Short-lived links to the private proof files.
  const proofPaths = (payments ?? []).map((p) => p.proof_path).filter((p): p is string => Boolean(p));
  const signed = proofPaths.length
    ? (await supabase.storage.from("payment-proofs").createSignedUrls(proofPaths, 300)).data ?? []
    : [];
  const proofUrl = (path: string | null) => (path ? signed.find((s) => s.path === path)?.signedUrl : undefined);

  const justSaved = typeof dicatat === "string" ? payments?.find((p) => p.id === dicatat && !p.voided_at) : undefined;
  const nextDue = inv.kind === "rent" && inv.period_end ? addDay(inv.period_end) : null;
  const bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pembayaran" className="inline-flex min-h-11 items-center text-sm font-medium text-emerald-700 hover:underline">
          ← Semua tagihan
        </Link>
        <h1 className="text-3xl sm:text-4xl">
          {inv.room_code} · {inv.tenant_name}
        </h1>
        <p className="mt-1 text-stone-600">{invoiceTitle(inv)}</p>
      </div>

      {justSaved && (
        <div role="status" className="space-y-3 rounded-3xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <p className="font-semibold text-emerald-900">
            Pembayaran {rupiah(Number(justSaved.amount))} tercatat.{" "}
            {inv.status === "paid" ? "Tagihan ini lunas." : `Sisa ${rupiah(inv.remaining)}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton
              label="Salin pesan untuk grup"
              text={receiptText(inv, { amount: Number(justSaved.amount), paid_on: justSaved.paid_on }, nextDue)}
              className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 text-sm font-semibold text-cream hover:bg-emerald-800"
            />
            <a
              href={waLink(receiptText(inv, { amount: Number(justSaved.amount), paid_on: justSaved.paid_on }, nextDue))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1f7a4d] ring-1 ring-stone-300 hover:bg-stone-50"
            >
              Buka WhatsApp
            </a>
            <Link href="/pembayaran" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50">
              Kembali ke tagihan
            </Link>
          </div>
          <p className="text-xs text-emerald-900/80">Salin lalu paste di grup keluarga, atau buka WhatsApp dengan pesan yang sudah terisi.</p>
        </div>
      )}

      <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className={"rounded-full px-2.5 py-0.5 text-sm font-semibold " + STATUS_CHIP[inv.status_label]}>
            {inv.status_label}
            {inv.days_late > 0 && ` ${inv.days_late} hari`}
          </span>
          <span className="text-sm text-stone-600">Jatuh tempo {formatDate(inv.due_date)}</span>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          <Money label="Tagihan" value={inv.amount} />
          <Money label="Sudah dibayar" value={inv.paid_amount} />
          <Money label="Sisa" value={inv.remaining} strong />
        </dl>
        {open && (
          <a
            href={waLink(reminderText(inv, bank), inv.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1f7a4d] ring-1 ring-stone-300 hover:bg-stone-50"
          >
            Ingatkan via WA ({formatWhatsapp(inv.whatsapp)})
          </a>
        )}
      </section>

      {open && (
        <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-lg">Tandai lunas</h2>
            <p className="mt-1 text-sm text-stone-600">
              Catat setelah transfer benar-benar masuk ke rekening. Bayar sebagian juga bisa; sisanya tetap tertagih.
            </p>
          </div>
          <PaymentForm invoiceId={inv.id} remaining={inv.remaining} today={todayJakarta()} dpAmount={dpAmount} />
        </section>
      )}

      <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg">Pembayaran</h2>
        {!payments?.length ? (
          <p className="text-sm text-stone-600">Belum ada pembayaran untuk tagihan ini.</p>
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
                      Transfer {formatDate(p.paid_on)}
                      {p.payer_name && ` · dari ${p.payer_name}`}
                    </p>
                    {p.voided_at && <p className="text-sm text-red-700">Dibatalkan: {p.void_reason}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 hover:underline">
                        Lihat bukti
                      </a>
                    )}
                    {isOwner && !p.voided_at && <VoidPayment invoiceId={inv.id} paymentId={p.id} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {proofPaths.length > 0 && <p className="text-xs text-stone-600">Tautan bukti berlaku 5 menit. Muat ulang halaman untuk membuka lagi.</p>}
      </section>
    </div>
  );
}

function Money({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-stone-600 sm:text-sm">{label}</dt>
      <dd className={"tabular-nums " + (strong ? "font-display text-lg font-bold text-stone-900 sm:text-xl" : "text-sm font-semibold text-stone-800 sm:text-base")}>
        {rupiah(value)}
      </dd>
    </div>
  );
}

function addDay(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
