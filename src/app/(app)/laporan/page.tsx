import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { EmptyRow, Panel, RoomBadge, StatusText, SummaryStrip } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { CHART, depositsHeld, ledger, monthTotals, type MonthTotals } from "@/lib/finance";
import { LineList, MonthChart } from "./parts";

export const metadata = { title: "Laporan Keuangan · Aqlan Residence" };

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => MONTH.format(new Date(m.slice(0, 7) + "-01T00:00:00Z"));
const lastDay = (m: string) => {
  const d = new Date(m.slice(0, 7) + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
};

export default async function ReportPage({ searchParams }: PageProps<"/laporan">) {
  const { tahun, bulan } = await searchParams;
  const supabase = await createClient();
  const today = todayJakarta();
  const thisYear = Number(today.slice(0, 4));
  const year = typeof tahun === "string" && /^\d{4}$/.test(tahun) && Number(tahun) <= thisYear ? Number(tahun) : thisYear;
  const lastMonth = year === thisYear ? today.slice(0, 7) : `${year}-12`;
  const month = typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan) && bulan.startsWith(String(year)) && bulan <= lastMonth ? bulan : lastMonth;

  const [totals, lines, held, { data: openRows }] = await Promise.all([
    monthTotals(supabase, `${year}-01-01`, `${year}-12-01`),
    ledger(supabase, `${month}-01`, lastDay(month)),
    depositsHeld(supabase),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
  ]);

  // All 12 months (up to now) so empty months still show.
  const months: MonthTotals[] = [];
  for (let m = 1; m <= Number(lastMonth.slice(5, 7)); m++) {
    const key = `${year}-${String(m).padStart(2, "0")}-01`;
    months.push(totals.find((t) => t.month === key) ?? { month: key, income: 0, depositKept: 0, bills: 0, repairs: 0, net: 0 });
  }
  // Skip empty months before the first recorded money (the app started
  // mid-year), but always keep the selected month.
  const firstUsed = months.findIndex((m) => m.income || m.depositKept || m.bills || m.repairs || m.month.startsWith(month));
  if (firstUsed > 0) months.splice(0, firstUsed);
  const yIncome = months.reduce((s, m) => s + m.income + m.depositKept, 0);
  const yOut = months.reduce((s, m) => s + m.bills + m.repairs, 0);
  const late = (openRows ?? []).map(toInvoice).filter((r) => r.status_label === "Terlambat");
  const arrears = late.reduce((s, r) => s + r.remaining, 0);
  const heldTotal = held.reduce((s, d) => s + d.amount, 0);

  const cur = months.find((m) => m.month.startsWith(month)) ?? months[months.length - 1];
  const inLines = lines.filter((l) => l.side === "in");
  const outLines = lines.filter((l) => l.side === "out");
  const recap = [
    `📊 Laporan keuangan ${monthName(month)}`,
    `Pemasukan: ${rupiah(cur.income + cur.depositKept)}`,
    `Pengeluaran: ${rupiah(cur.bills + cur.repairs)}`,
    ...(cur.bills ? [`  · Bill gedung ${rupiah(cur.bills)}`] : []),
    ...(cur.repairs ? [`  · Perbaikan ${rupiah(cur.repairs)}`] : []),
    `Bersih: ${rupiah(cur.net)}`,
    "",
    `Tunggakan saat ini: ${rupiah(arrears)}${late.length ? ` (${late.length} tagihan)` : ""}`,
    `Deposit dipegang: ${rupiah(heldTotal)} (bukan pendapatan)`,
  ].join("\n");

  return (
    <div className="space-y-8">
      <PageHeader title="Laporan Keuangan" subtitle="Uang masuk dan keluar per bulan, dihitung pada tanggal transfer." />

      <SummaryStrip
        heading={
          <nav aria-label="Pilih tahun" className="flex w-full items-center justify-between gap-2">
            <Link
              href={`/laporan?tahun=${year - 1}`}
              aria-label="Tahun sebelumnya"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg font-semibold text-cream hover:bg-white/10"
            >
              ‹
            </Link>
            <h2 className="text-lg text-cream">Tahun {year}</h2>
            {year < thisYear ? (
              <Link
                href={`/laporan?tahun=${year + 1}`}
                aria-label="Tahun berikutnya"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg font-semibold text-cream hover:bg-white/10"
              >
                ›
              </Link>
            ) : (
              <span className="min-w-11" aria-hidden="true" />
            )}
          </nav>
        }
        figures={[
          { label: "Pemasukan", value: rupiah(yIncome), note: "Sewa, biaya lain, potongan deposit" },
          { label: "Pengeluaran", value: rupiah(yOut), note: "Bill gedung dan perbaikan" },
          { label: "Bersih", value: rupiah(yIncome - yOut), tone: yIncome - yOut >= 0 ? "good" : "alert" },
          { label: "Deposit dipegang", value: rupiah(heldTotal), note: "Uang penghuni, bukan pendapatan" },
        ]}
      />

      <Panel
        title="Per bulan"
        id="months"
        action={
          <a href={`/laporan/csv?tahun=${year}`} className="text-sm font-semibold text-emerald-800 hover:underline">
            Unduh CSV {year}
          </a>
        }
      >
        <MonthChart months={months} selected={month} />
      </Panel>

      <section aria-labelledby="detail" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <h2 id="detail" className="text-lg">
              Rincian {monthName(month)}
            </h2>
            <p className="text-sm text-stone-600">
              Masuk <span className="font-display font-extrabold tabular-nums" style={{ color: CHART.income }}>{rupiah(cur.income + cur.depositKept)}</span>, keluar{" "}
              <span className="font-display font-extrabold tabular-nums" style={{ color: CHART.expense }}>{rupiah(cur.bills + cur.repairs)}</span>, bersih{" "}
              <span className="font-display font-extrabold tabular-nums text-stone-900">{rupiah(cur.net)}</span>
            </p>
          </div>
          <CopyButton label="Salin ringkasan untuk grup" text={recap} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <LineList title="Uang masuk" lines={inLines} empty="Belum ada pembayaran di bulan ini." />
          <LineList title="Uang keluar" lines={outLines} empty="Belum ada bill atau perbaikan dibayar di bulan ini." />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Panel
          title="Tunggakan saat ini"
          id="arrears"
          action={<span className="font-display font-extrabold tabular-nums text-stone-900">{rupiah(arrears)}</span>}
        >
          {late.length === 0 ? (
            <EmptyRow>Tidak ada tagihan yang terlambat.</EmptyRow>
          ) : (
            <ul className="divide-y divide-stone-100">
              {late.map((r) => (
                <li key={r.id}>
                  <Link href={`/pembayaran/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <RoomBadge code={r.room_code} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-stone-900">{r.tenant_name}</span>
                      <span className="block truncate text-sm text-stone-600">{invoiceTitle(r)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-display font-extrabold tabular-nums text-stone-900">{rupiah(r.remaining)}</span>
                      <StatusText label="Terlambat" daysLate={r.days_late} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Deposit dipegang"
          id="deposits"
          action={<span className="font-display font-extrabold tabular-nums text-stone-900">{rupiah(heldTotal)}</span>}
        >
          {held.length === 0 ? (
            <EmptyRow>Belum ada deposit yang dibayar.</EmptyRow>
          ) : (
            <ul className="divide-y divide-stone-100">
              {held.map((d) => (
                <li key={d.room + d.name} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <RoomBadge code={d.room} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-stone-900">{d.name}</span>
                    <span className="block text-sm text-stone-600">Sejak {formatDate(d.since)}</span>
                  </span>
                  <span className="font-display font-extrabold tabular-nums text-stone-900">{rupiah(d.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-stone-100 px-4 py-3 text-xs text-stone-600 sm:px-5">
            Dikembalikan saat penghuni keluar, dikurangi kerusakan. Yang dipotong baru dihitung sebagai pemasukan.
          </p>
        </Panel>
      </div>
    </div>
  );
}
