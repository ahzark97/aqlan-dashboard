import type { Metadata } from "next";
import Link from "next/link";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus } from "@/components/building";
import { PageHeader } from "@/components/page-header";
import { SetupChecklist } from "./setup-checklist";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import {
  INVOICE_COLUMNS,
  STATUS_CHIP,
  invoiceTitle,
  reminderText,
  toInvoice,
  todayJakarta,
  waLink,
  type Bank,
  type InvoiceRow,
} from "@/lib/invoices";

export const metadata: Metadata = { title: "Dashboard · Aqlan Residence" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Dashboard" subtitle="Ringkasan Kost Aqlan Kemayoran." />

      <SetupChecklist />

      <MoneyPanel />

      <OccupancyPanel />
    </div>
  );
}

async function OccupancyPanel() {
  const { rooms, error } = await listRooms();
  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        Data kamar tidak terbaca. Muat ulang halaman.
      </div>
    );
  }
  const counts = countByStatus(rooms);
  const total = rentableCount(rooms);

  return (
    <section
      aria-labelledby="okupansi"
      className="grid items-center gap-6 rounded-3xl border border-stone-200 bg-white p-5 sm:p-7 md:grid-cols-[1fr_1.15fr]"
    >
      <div>
        <h2 id="okupansi" className="text-base font-semibold text-stone-600">
          Kamar terisi
        </h2>
        <p className="mt-1 font-display text-6xl font-bold leading-none tracking-tight text-emerald-800 tabular sm:text-7xl">
          {counts.terisi}
          <span className="text-3xl font-semibold text-stone-400 sm:text-4xl">/{total}</span>
        </p>
        <p className="mt-3 text-sm text-stone-600">
          {counts.kosong} kamar kosong siap disewakan
          {counts.dipesan > 0 && `, ${counts.dipesan} sudah dipesan`}.
        </p>
        <Link
          href="/kamar"
          className="mt-5 inline-flex items-center rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-cream hover:bg-emerald-800"
        >
          Lihat semua kamar
        </Link>
      </div>
      <Building rooms={rooms} size="sm" />
    </section>
  );
}

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

// This month's income, arrears, and the bills that need action.
async function MoneyPanel() {
  const supabase = await createClient();
  // Make sure rent bills due in the next 7 days and this month's building
  // bills exist (both idempotent).
  await Promise.all([
    supabase.rpc("generate_due_invoices", { p_horizon_days: 7 }),
    supabase.rpc("generate_monthly_bills"),
  ]);

  const today = todayJakarta();
  const monthStart = today.slice(0, 8) + "01";
  const weekAhead = new Date(today + "T00:00:00Z");
  weekAhead.setUTCDate(weekAhead.getUTCDate() + 7);
  const [{ data: paid, error: paidErr }, { data: open, error: openErr }, { data: settings }, { data: spent }, { data: billsDue }] = await Promise.all([
    supabase
      .from("payments")
      .select("amount, invoice:invoices!inner(kind)")
      .is("voided_at", null)
      .gte("paid_on", monthStart)
      .lte("paid_on", today),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    supabase.from("property_settings").select("bank_name, bank_account_number, bank_account_holder").maybeSingle(),
    supabase.from("expenses").select("amount").gte("paid_on", monthStart).lte("paid_on", today),
    supabase
      .from("expenses")
      .select("id, description, amount, due_date")
      .is("paid_on", null)
      .not("due_date", "is", null)
      .lte("due_date", weekAhead.toISOString().slice(0, 10))
      .order("due_date"),
  ]);
  const expenses = (spent ?? []).reduce((s, e) => s + Number(e.amount ?? 0), 0);
  if (paidErr || openErr) {
    return (
      <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        Data pembayaran tidak terbaca. Muat ulang halaman.
      </p>
    );
  }

  // Deposits are money held for the tenant, not income.
  let income = 0;
  let deposits = 0;
  for (const p of (paid ?? []) as unknown as { amount: string; invoice: { kind: string } }[]) {
    if (p.invoice.kind === "deposit") deposits += Number(p.amount);
    else income += Number(p.amount);
  }
  const rows = (open ?? []).map(toInvoice);
  const late = rows.filter((r) => r.status_label === "Terlambat");
  const upcoming = rows.filter((r) => r.status_label !== "Terlambat");
  const arrears = late.reduce((s, r) => s + r.remaining, 0);
  const bank: Bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
  };

  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/pembayaran?tab=riwayat" className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 hover:ring-emerald-400">
          <dt className="text-sm text-stone-600">Pemasukan {MONTH.format(new Date(monthStart + "T00:00:00Z"))}</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-800 sm:text-4xl">{rupiah(income)}</dd>
          <dd className="mt-1 text-sm text-stone-600">
            {deposits > 0 ? `Belum termasuk deposit masuk ${rupiah(deposits)} (dikembalikan saat keluar).` : "Sewa dan biaya lain yang sudah dicatat lunas."}
          </dd>
        </Link>
        <Link href="/bill" className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 hover:ring-emerald-400">
          <dt className="text-sm text-stone-600">Bill gedung dibayar</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-stone-900 sm:text-4xl">{rupiah(expenses)}</dd>
          <dd className="mt-1 text-sm text-stone-600">Sisa bulan ini {rupiah(income - expenses)} setelah bill.</dd>
        </Link>
        <Link
          href="/pembayaran"
          className={"rounded-3xl p-5 ring-1 " + (late.length ? "bg-red-50 ring-red-200 hover:ring-red-400" : "bg-white ring-stone-200 hover:ring-emerald-400")}
        >
          <dt className={"text-sm " + (late.length ? "text-red-800" : "text-stone-600")}>Tunggakan</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-stone-900 sm:text-4xl">{rupiah(arrears)}</dd>
          <dd className="mt-1 text-sm text-stone-600">
            {late.length ? `${late.length} tagihan lewat jatuh tempo.` : "Tidak ada yang terlambat."}
          </dd>
        </Link>
      </dl>

      {late.length > 0 && <BillList title="Terlambat" rows={late} bank={bank} />}
      {(billsDue ?? []).length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg">Bill gedung yang harus dibayar</h2>
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
            {(billsDue ?? []).map((b) => {
              const late = b.due_date! < today;
              return (
                <li key={b.id}>
                  <Link href="/bill" className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-stone-50">
                    <span className="min-w-0">
                      <span className="block font-semibold text-stone-900">{b.description}</span>
                      <span className="block text-sm text-stone-600">Jatuh tempo {formatDate(b.due_date)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + (late ? "bg-red-100 text-red-800" : "bg-stone-100 text-stone-700")}>
                        {late ? "Terlambat" : "Belum bayar"}
                      </span>
                      <span className={"font-semibold tabular-nums " + (b.amount == null ? "text-gold-700" : "text-stone-900")}>
                        {b.amount == null ? "Isi nominal" : rupiah(Number(b.amount))}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <BillList
        title="Jatuh tempo 7 hari ke depan"
        rows={upcoming}
        bank={bank}
        empty="Tidak ada tagihan yang jatuh tempo minggu ini."
      />
    </div>
  );
}

function BillList({ title, rows, bank, empty }: { title: string; rows: InvoiceRow[]; bank: Bank; empty?: string }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg">{title}</h2>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-stone-600 ring-1 ring-stone-200">{empty}</p>
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <Link href={`/pembayaran/${r.id}`} className="min-w-0 flex-1 hover:underline">
                <span className="block font-semibold text-stone-900">
                  {r.room_code} · {r.tenant_name}
                </span>
                <span className="block text-sm text-stone-600">
                  {invoiceTitle(r)} · jatuh tempo {formatDate(r.due_date)}
                </span>
              </Link>
              <span className="flex items-center gap-2">
                <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + STATUS_CHIP[r.status_label]}>
                  {r.status_label}
                  {r.days_late > 0 && ` ${r.days_late} hari`}
                </span>
                <span className="font-semibold tabular-nums text-stone-900">{rupiah(r.remaining)}</span>
              </span>
              {r.status_label === "Terlambat" && (
                <a
                  href={waLink(reminderText(r, bank), r.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-[#1f7a4d] ring-1 ring-stone-300 hover:bg-stone-50 sm:w-auto"
                >
                  Ingatkan via WA
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
