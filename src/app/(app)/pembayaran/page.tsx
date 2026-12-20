import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { EmptyRow, Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { InvoiceRowItem } from "@/components/invoice-row";
import { formatDate, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, invoiceTitle, recapText, toInvoice, type Bank, type InvoiceRow } from "@/lib/invoices";

export const metadata = { title: "Pembayaran · Aqlan Residence" };

export default async function PaymentsPage({ searchParams }: PageProps<"/pembayaran">) {
  const { tab } = await searchParams;
  const history = tab === "riwayat";

  return (
    <div className="space-y-6">
      <PageHeader title="Pembayaran" subtitle="Tagihan sewa dan deposit, tandai lunas, dan kirim pengingat WhatsApp." />
      <nav aria-label="Tampilan" className="inline-flex rounded-full bg-stone-100 p-1 ring-1 ring-stone-200">
        <Tab href="/pembayaran" active={!history}>Tagihan</Tab>
        <Tab href="/pembayaran?tab=riwayat" active={history}>Riwayat</Tab>
      </nav>
      {history ? <History /> : <OpenInvoices />}
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold " +
        (active ? "bg-white text-emerald-800 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:text-stone-900")
      }
    >
      {children}
    </Link>
  );
}

async function OpenInvoices() {
  const supabase = await createClient();
  // Make sure every rent bill due in the next 7 days exists (idempotent).
  await supabase.rpc("generate_due_invoices", { p_horizon_days: 7 });

  const [{ data, error }, { data: settings }] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    supabase.from("property_settings").select("bank_name, bank_account_number, bank_account_holder").maybeSingle(),
  ]);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Tagihan gagal dimuat. Muat ulang halaman.</p>;
  }
  const bank: Bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
  };
  const rows = (data ?? []).map(toInvoice);
  const late = rows.filter((r) => r.status_label === "Terlambat");
  const upcoming = rows.filter((r) => r.status_label !== "Terlambat");
  const sum = (list: InvoiceRow[]) => list.reduce((s, r) => s + r.remaining, 0);

  return (
    <div className="space-y-8">
      <SummaryStrip
        figures={[
          {
            label: "Terlambat",
            value: rupiah(sum(late)),
            note: late.length ? `${late.length} tagihan lewat jatuh tempo` : "Tidak ada yang terlambat",
            tone: late.length ? "alert" : "plain",
          },
          { label: "Jatuh tempo 7 hari", value: rupiah(sum(upcoming)), note: `${upcoming.length} tagihan` },
        ]}
      />

      {!bank.number && (
        <p className="rounded-2xl bg-gold-50 px-4 py-3 text-sm text-stone-800 ring-1 ring-gold-200">
          Nomor rekening belum diisi, jadi pesan pengingat belum mencantumkannya.{" "}
          <Link href="/pengaturan" className="font-semibold text-emerald-800 underline">Isi di Pengaturan</Link>
        </p>
      )}

      {rows.length === 0 ? (
        <Panel title="Tagihan">
          <EmptyRow>Semua tagihan sudah lunas. Tagihan sewa berikutnya muncul di sini 7 hari sebelum jatuh tempo.</EmptyRow>
        </Panel>
      ) : (
        <>
          {late.length > 0 && (
            <Panel title="Terlambat" id="late">
              <ul className="divide-y divide-stone-100">
                {late.map((r) => (
                  <InvoiceRowItem key={r.id} inv={r} bank={bank} />
                ))}
              </ul>
            </Panel>
          )}
          {upcoming.length > 0 && (
            <Panel title="Belum jatuh tempo" id="upcoming">
              <ul className="divide-y divide-stone-100">
                {upcoming.map((r) => (
                  <InvoiceRowItem key={r.id} inv={r} bank={bank} />
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

type PaymentRow = {
  id: string;
  amount: number;
  paid_on: string;
  payer_name: string | null;
  voided_at: string | null;
  invoice: {
    id: string;
    kind: InvoiceRow["kind"];
    period_start: string | null;
    period_end: string | null;
    description: string | null;
    tenancy: { room: { code: string }; tenant: { full_name: string } };
  };
};

async function History() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, amount, paid_on, payer_name, voided_at, invoice:invoices!inner(id, kind, period_start, period_end, description, tenancy:tenancies!inner(room:rooms!inner(code), tenant:tenants!inner(full_name)))",
    )
    .order("paid_on", { ascending: false })
    .order("recorded_at", { ascending: false })
    .limit(200);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Riwayat gagal dimuat. Muat ulang halaman.</p>;
  }
  const rows = (data ?? []) as unknown as PaymentRow[];
  if (!rows.length) {
    return (
      <Panel title="Riwayat">
        <EmptyRow>Belum ada pembayaran yang dicatat.</EmptyRow>
      </Panel>
    );
  }

  // Group by calendar month of the transfer date.
  const months = new Map<string, PaymentRow[]>();
  for (const p of rows) {
    const key = p.paid_on.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-8">
      {[...months].map(([key, list]) => {
        const kept = list.filter((p) => !p.voided_at);
        const total = kept.reduce((s, p) => s + Number(p.amount), 0);
        const label = monthName.format(new Date(key + "-01T00:00:00Z"));
        const recap = recapText(
          label,
          [...kept].reverse().map((p) => ({
            room: p.invoice.tenancy.room.code,
            name: p.invoice.tenancy.tenant.full_name,
            title: invoiceTitle(p.invoice),
            amount: Number(p.amount),
            paid_on: p.paid_on,
          })),
        );
        return (
          <section key={key} className="space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-3 px-1">
              <div>
                <h2 className="text-lg">{label}</h2>
                <p className="text-sm text-stone-600">
                  Masuk <span className="font-display font-extrabold tabular-nums text-emerald-800">{rupiah(total)}</span>, {kept.length} pembayaran
                </p>
              </div>
              {kept.length > 0 && <CopyButton label="Salin rekap untuk grup" text={recap} />}
            </div>
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
              {list.map((p) => (
                <li key={p.id}>
                  <Link href={`/pembayaran/${p.invoice.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <RoomBadge code={p.invoice.tenancy.room.code} />
                    <span className="min-w-0 flex-1">
                      <span className={"block truncate font-semibold " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                        {p.invoice.tenancy.tenant.full_name}
                      </span>
                      <span className="block truncate text-sm text-stone-600">
                        {formatDate(p.paid_on)}, {invoiceTitle(p.invoice)}
                        {p.voided_at && " (dibatalkan)"}
                      </span>
                    </span>
                    <span className={"shrink-0 font-display font-extrabold tabular-nums " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                      {rupiah(Number(p.amount))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
