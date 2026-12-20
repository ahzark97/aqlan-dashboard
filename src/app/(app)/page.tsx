import type { Metadata } from "next";
import Link from "next/link";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus } from "@/components/building";
import { PageHeader } from "@/components/page-header";
import { SetupChecklist } from "./setup-checklist";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, toInvoice, todayJakarta, type Bank } from "@/lib/invoices";
import { BillIcon, EmptyRow, Panel, StatusText, SummaryStrip } from "@/components/ledger";
import { InvoiceRowItem } from "@/components/invoice-row";

export const metadata: Metadata = { title: "Dashboard · Aqlan Residence" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Dashboard" subtitle="Ringkasan Kost Aqlan Kemayoran." />

      <SetupChecklist />

      <MoneyPanel />

      <FacilityNotice />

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
          className="mt-5 inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-5 text-sm font-semibold text-cream hover:bg-emerald-800"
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
      .select("id, description, category, amount, due_date")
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

  const net = income - expenses;
  const due = billsDue ?? [];

  return (
    <div className="space-y-8">
      <SummaryStrip
        heading={<h2 className="text-base font-semibold text-cream">{MONTH.format(new Date(monthStart + "T00:00:00Z"))}</h2>}
        figures={[
          {
            label: "Pemasukan",
            value: rupiah(income),
            note: deposits > 0 ? `Belum termasuk deposit ${rupiah(deposits)}` : "Sewa dan biaya lain",
            href: "/pembayaran?tab=riwayat",
          },
          { label: "Bill gedung", value: rupiah(expenses), note: "Sudah dibayar", href: "/bill" },
          { label: "Sisa", value: rupiah(net), note: "Pemasukan dikurangi bill", tone: net >= 0 ? "good" : "alert" },
          {
            label: "Tunggakan",
            value: rupiah(arrears),
            note: late.length ? `${late.length} tagihan terlambat` : "Tidak ada yang terlambat",
            href: "/pembayaran",
            tone: late.length ? "alert" : "plain",
          },
        ]}
      />

      {late.length > 0 && (
        <Panel title="Perlu ditagih" id="late">
          <ul className="divide-y divide-stone-100">
            {late.map((r) => (
              <InvoiceRowItem key={r.id} inv={r} bank={bank} actions="remind" />
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <Panel
          title="Sewa jatuh tempo minggu ini"
          id="upcoming"
          action={<Link href="/pembayaran" className="text-sm font-semibold text-emerald-800 hover:underline">Semua tagihan</Link>}
        >
          {upcoming.length === 0 ? (
            <EmptyRow>Tidak ada sewa yang jatuh tempo dalam 7 hari.</EmptyRow>
          ) : (
            <ul className="divide-y divide-stone-100">
              {upcoming.map((r) => (
                <InvoiceRowItem key={r.id} inv={r} bank={bank} actions="none" />
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Bill gedung"
          id="bills"
          action={<Link href="/bill" className="text-sm font-semibold text-emerald-800 hover:underline">Buka Bill Bulanan</Link>}
        >
          {due.length === 0 ? (
            <EmptyRow>Tidak ada bill gedung yang jatuh tempo dalam 7 hari.</EmptyRow>
          ) : (
            <ul className="divide-y divide-stone-100">
              {due.map((b) => {
                const isLate = b.due_date! < today;
                return (
                  <li key={b.id}>
                    <Link href="/bill" className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                      <BillIcon category={b.category} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-stone-900">{b.description}</span>
                        <span className="block text-sm text-stone-600">Jatuh tempo {formatDate(b.due_date)}</span>
                      </span>
                      <span className="text-right">
                        <span className={"block font-display font-extrabold tabular-nums " + (b.amount == null ? "text-gold-700" : "text-stone-900")}>
                          {b.amount == null ? "Isi nominal" : rupiah(Number(b.amount))}
                        </span>
                        <StatusText label={isLate ? "Terlambat" : "Belum bayar"} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

// Only shows when an item is broken or needs repair.
async function FacilityNotice() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("facility_items")
    .select("id, room:rooms(code)")
    .neq("condition", "tersedia");
  const list = (data ?? []) as unknown as { id: string; room: { code: string } | null }[];
  if (!list.length) return null;
  const places = [...new Set(list.map((i) => (i.room ? `kamar ${i.room.code}` : "area bersama")))];
  return (
    <Link
      href="/fasilitas#issues"
      className="flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-4 ring-1 ring-stone-200 hover:bg-stone-50"
    >
      <span>
        <span className="block font-semibold text-stone-900">{list.length} barang perlu perbaikan atau diganti</span>
        <span className="block text-sm text-stone-600">Di {places.slice(0, 4).join(", ")}{places.length > 4 ? ", dan lainnya" : ""}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-emerald-800">Lihat fasilitas</span>
    </Link>
  );
}
