import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { formatDate, rupiah } from "@/lib/format";
import {
  INVOICE_COLUMNS,
  STATUS_CHIP,
  invoiceTitle,
  recapText,
  reminderText,
  toInvoice,
  waLink,
  type Bank,
  type InvoiceRow,
} from "@/lib/invoices";

export const metadata = { title: "Pembayaran · Aqlan Residence" };

export default async function PaymentsPage({ searchParams }: PageProps<"/pembayaran">) {
  const { tab } = await searchParams;
  const history = tab === "riwayat";

  return (
    <div className="space-y-6">
      <PageHeader title="Pembayaran" subtitle="Tagihan sewa dan deposit, tandai lunas, dan kirim pengingat WhatsApp." />
      <nav aria-label="Tampilan" className="flex gap-2">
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
        "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold " +
        (active ? "bg-emerald-800 text-cream" : "bg-white text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50")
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

  if (!rows.length) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center">
        <p className="font-display text-lg font-semibold text-stone-900">Semua tagihan sudah lunas</p>
        <p className="mt-1 text-sm text-stone-600">Tagihan sewa berikutnya muncul di sini 7 hari sebelum jatuh tempo.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3">
        <Stat label="Terlambat" value={rupiah(late.reduce((s, r) => s + r.remaining, 0))} note={`${late.length} tagihan`} tone={late.length ? "red" : "plain"} />
        <Stat label="Jatuh tempo 7 hari ke depan" value={rupiah(upcoming.reduce((s, r) => s + r.remaining, 0))} note={`${upcoming.length} tagihan`} tone="plain" />
      </dl>
      {late.length > 0 && <Group title="Terlambat" rows={late} bank={bank} />}
      {upcoming.length > 0 && <Group title="Belum jatuh tempo" rows={upcoming} bank={bank} />}
      {!bank.number && (
        <p className="rounded-xl bg-gold-50 px-4 py-3 text-sm text-stone-800 ring-1 ring-gold-200">
          Nomor rekening belum diisi, jadi pesan pengingat belum mencantumkannya.{" "}
          <Link href="/pengaturan" className="font-semibold text-emerald-800 underline">Isi di Pengaturan</Link>
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone: "red" | "plain" }) {
  return (
    <div className={"rounded-2xl p-4 ring-1 " + (tone === "red" ? "bg-red-50 ring-red-200" : "bg-white ring-stone-200")}>
      <dt className={"text-sm " + (tone === "red" ? "text-red-800" : "text-stone-600")}>{label}</dt>
      <dd className="mt-1 font-display text-xl font-bold text-stone-900 tabular-nums sm:text-2xl">{value}</dd>
      <dd className="text-xs text-stone-600">{note}</dd>
    </div>
  );
}

function Group({ title, rows, bank }: { title: string; rows: InvoiceRow[]; bank: Bank }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg">{title}</h2>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="font-semibold text-stone-900">
                  <span className="font-display">{r.room_code}</span> · {r.tenant_name}
                </p>
                <p className="text-sm text-stone-600">{invoiceTitle(r)}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-lg font-bold tabular-nums text-stone-900">{rupiah(r.remaining)}</p>
                {r.paid_amount > 0 && <p className="text-xs text-stone-600">dari {rupiah(r.amount)}</p>}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + STATUS_CHIP[r.status_label]}>
                {r.status_label}
                {r.days_late > 0 && ` ${r.days_late} hari`}
              </span>
              <span className="text-stone-600">Jatuh tempo {formatDate(r.due_date)}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/pembayaran/${r.id}`}
                className="inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 text-sm font-semibold text-cream hover:bg-emerald-800"
              >
                Tandai lunas
              </Link>
              <a
                href={waLink(reminderText(r, bank), r.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1f7a4d] ring-1 ring-stone-300 hover:bg-stone-50"
              >
                Ingatkan via WA
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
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
    return <p className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">Belum ada pembayaran yang dicatat.</p>;
  }

  // Group by calendar month of the transfer date.
  const months = new Map<string, PaymentRow[]>();
  for (const p of rows) {
    const key = p.paid_on.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-6">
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
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-lg">{label}</h2>
              <p className="text-sm text-stone-600">
                Masuk <span className="font-semibold tabular-nums text-stone-900">{rupiah(total)}</span>
              </p>
            </div>
            {kept.length > 0 && <CopyButton label="Salin rekap untuk grup" text={recap} />}
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
              {list.map((p) => (
                <li key={p.id}>
                  <Link href={`/pembayaran/${p.invoice.id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 hover:bg-stone-50">
                    <span className="min-w-0">
                      <span className={"block truncate font-medium " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                        {p.invoice.tenancy.room.code} · {p.invoice.tenancy.tenant.full_name}
                      </span>
                      <span className="block truncate text-sm text-stone-600">
                        {formatDate(p.paid_on)} · {invoiceTitle(p.invoice)}
                        {p.voided_at && " · dibatalkan"}
                      </span>
                    </span>
                    <span className={"shrink-0 font-semibold tabular-nums " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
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
