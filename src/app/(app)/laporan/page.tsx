import { defaultTerm, rentTerms } from "@/lib/house";
import { NoAccessPage } from "@/components/no-access";
import { NeedsPlanPage } from "@/components/needs-plan";
import { getCurrentUser, seesReports } from "@/lib/auth";
import { planHas } from "@/lib/plan";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, Panel, RoomBadge, StatusText, SummaryStrip } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { SavePicture } from "@/components/chart-picture";
import { emptyRooms } from "@/lib/empty-rooms";
import { depositsHeld, ledger, monthTotals, occupancyByMonth, roomIncome, roomStays, type MonthTotals } from "@/lib/finance";
import { Downloads, EmptyRoomsChart, LineList, MonthChart, MonthHero, OccupancyChart, RoomIncomeChart, pictures } from "./parts";

export const generateMetadata = () => titled("Laporan Keuangan", "Financial Report");

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const monthName = (m: string) => MONTH.format(new Date(m.slice(0, 7) + "-01T00:00:00Z"));
const lastDay = (m: string) => {
  const d = new Date(m.slice(0, 7) + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
};

export default async function ReportPage({ searchParams }: PageProps<"/laporan">) {
  if (!(await seesReports())) return <NoAccessPage title={["Laporan Keuangan", "Financial Report"]} />;
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage page="report" />;
  const { tahun, bulan } = await searchParams;
  const supabase = await createClient();
  const { t: tr, lang } = await getT();
  const shownMonth = (m: string) =>
    new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(m.slice(0, 7) + "-01T00:00:00Z"));
  const today = todayJakarta();
  const thisYear = Number(today.slice(0, 4));
  const year = typeof tahun === "string" && /^\d{4}$/.test(tahun) && Number(tahun) <= thisYear ? Number(tahun) : thisYear;
  const lastMonth = year === thisYear ? today.slice(0, 7) : `${year}-12`;
  const month = typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan) && bulan.startsWith(String(year)) && bulan <= lastMonth ? bulan : lastMonth;

  const monthKeys = Array.from({ length: Number(lastMonth.slice(5, 7)) }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);

  const [totals, lines, held, { data: openRows }, perRoom, { data: roomRows }, lived, stays, { data: kos }] = await Promise.all([
    monthTotals(supabase, `${year}-01-01`, `${year}-12-01`),
    ledger(supabase, `${month}-01`, lastDay(month), lang),
    depositsHeld(supabase),
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    roomIncome(supabase, `${year}-01-01`, lastDay(lastMonth)),
    supabase.from("rooms").select("code, floor, blocked_reason").order("code"),
    occupancyByMonth(supabase, monthKeys),
    roomStays(supabase, await rentTerms(), await defaultTerm()),
    supabase.from("property_settings").select("property_name").maybeSingle(),
  ]);
  const roomTotals = (roomRows ?? []).map((r) => ({
    code: r.code as string,
    floor: Number(r.floor),
    amount: perRoom.get(r.code as string) ?? 0,
    offList: r.blocked_reason === "family_use" && !perRoom.get(r.code as string),
  }));

  // All 12 months (up to now) so empty months still show.
  const months: MonthTotals[] = monthKeys.map(
    (key) => totals.find((t) => t.month === key) ?? { month: key, income: 0, depositKept: 0, bills: 0, repairs: 0, net: 0 },
  );
  // Skip empty months before the first recorded money (the app started
  // mid-year), but always keep the selected month.
  const firstUsed = months.findIndex((m) => m.income || m.depositKept || m.bills || m.repairs || m.month.startsWith(month));
  if (firstUsed > 0) months.splice(0, firstUsed);
  const occupancy = lived.filter((o) => months.some((m) => m.month === o.month));
  const rentable = (roomRows ?? []).filter((r) => r.blocked_reason !== "family_use").length;
  const yIncome = months.reduce((s, m) => s + m.income + m.depositKept, 0);
  const yOut = months.reduce((s, m) => s + m.bills + m.repairs, 0);
  const late = (openRows ?? []).map(toInvoice).filter((r) => r.status_label === "Terlambat");
  const arrears = late.reduce((s, r) => s + r.remaining, 0);
  const heldTotal = held.reduce((s, d) => s + d.amount, 0);

  const cur = months.find((m) => m.month.startsWith(month)) ?? months[months.length - 1];
  const prev = months[months.indexOf(cur) - 1] ?? null;
  const inLines = lines.filter((l) => l.side === "in");
  const outLines = lines.filter((l) => l.side === "out");
  // Empty rooms, this year up to today. The strips start in the first month
  // any room is known, not in January, when Kozin began later in the year.
  const until = lastDay(lastMonth) < today ? lastDay(lastMonth) : today;
  const empty = emptyRooms(stays, `${year}-01-01`, until);
  const emptyFrom = empty.length ? `${empty.reduce((m, r) => (r.since < m ? r.since : m), until).slice(0, 7)}-01` : `${year}-01-01`;
  const now = month === today.slice(0, 7); // the month that is still running
  const step = (m: string, by: number) => { const d = new Date(m + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + by); return d.toISOString().slice(0, 7); };
  const monthHref = (m: string) => `/laporan?tahun=${m.slice(0, 4)}&bulan=${m}`;
  const arrow = "grid h-11 w-11 place-items-center rounded-full bg-stone-50 text-stone-700 ring-1 ring-stone-200 hover:bg-emerald-50 hover:text-emerald-800";
  const detailTitle = `${tr("Rincian", "Details for")} ${shownMonth(month)}`;
  const pic = pictures({ kos: kos?.property_name?.trim() || "Kos", year, months, title: detailTitle, lines, cur, rooms: roomTotals, occupancy, rentable, empty, from: emptyFrom, to: until, lang });
  const recap = [
    `📊 Laporan keuangan ${monthName(month)}`,
    `Pemasukan: ${rupiah(cur.income + cur.depositKept)}`,
    `Pengeluaran: ${rupiah(cur.bills + cur.repairs)}`,
    ...(cur.bills ? [`  · Biaya operasional dan komisi ${rupiah(cur.bills)}`] : []),
    ...(cur.repairs ? [`  · Perbaikan ${rupiah(cur.repairs)}`] : []),
    `Bersih: ${rupiah(cur.net)}`,
    "",
    `Tunggakan saat ini: ${rupiah(arrears)}${late.length ? ` (${late.length} tagihan)` : ""}`,
    `Deposit dipegang: ${rupiah(heldTotal)} (bukan pendapatan)`,
  ].join("\n");

  return (
    <div className="space-y-8">
      <PageHeader pic="profit"
        title={tr("Laporan Keuangan", "Financial Report")}
        subtitle={tr("Uang masuk dan keluar per bulan, dihitung pada tanggal transfer.", "Money in and out each month, counted on the transfer date.")}
      />

      <section aria-labelledby="detail" className="scroll-mt-6 space-y-6">
        <MonthHero
          cur={cur}
          prev={prev}
          best={months.length > 1 && cur.net === Math.max(...months.map((m) => m.net))}
          title={shownMonth(month)}
          now={now}
          nav={
            <nav aria-label={tr("Pilih bulan", "Choose month")} className="flex items-center gap-2">
              <Link href={monthHref(step(month, -1))} aria-label={tr("Bulan sebelumnya", "Previous month")} className={arrow}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Link>
              {!now && <Link href={monthHref(step(month, 1))} aria-label={tr("Bulan berikutnya", "Next month")} className={arrow}><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>}
              {!now && <Link href="/laporan#detail" className="key key-soft key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{tr("Ke bulan ini", "This month")}</Link>}
            </nav>
          }
          lines={lines}
          lang={lang}
          action={
            <>
              {lines.length > 0 && <SavePicture picture={pic.month} />}
              <CopyButton label={tr("Salin ringkasan untuk grup", "Copy summary for the group")} text={recap} />
            </>
          }
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <LineList title={tr("Uang masuk", "Money in")} lines={inLines} pic="wallet" empty={tr("Belum ada pembayaran di bulan ini.", "No payments this month yet.")} lang={lang} />
          <LineList
            title={tr("Uang keluar", "Money out")}
            lines={outLines}
            pic="bills"
            empty={tr("Belum ada biaya operasional atau perbaikan dibayar di bulan ini.", "No bills or repairs paid this month yet.")}
            lang={lang}
          />
        </div>
      </section>

      <SummaryStrip
        heading={
          <nav aria-label={tr("Pilih tahun", "Choose year")} className="flex w-full items-center justify-between gap-2">
            <Link
              href={`/laporan?tahun=${year - 1}`}
              aria-label={tr("Tahun sebelumnya", "Previous year")}
              className="grid h-11 w-11 place-items-center rounded-full bg-stone-50 text-stone-700 ring-1 ring-stone-200 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <h2 className="text-lg">
              {tr("Tahun", "Year")} {year}
            </h2>
            {year < thisYear ? (
              <Link
                href={`/laporan?tahun=${year + 1}`}
                aria-label={tr("Tahun berikutnya", "Next year")}
                className="grid h-11 w-11 place-items-center rounded-full bg-stone-50 text-stone-700 ring-1 ring-stone-200 hover:bg-emerald-50 hover:text-emerald-800"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="min-w-11" aria-hidden="true" />
            )}
          </nav>
        }
        figures={[
          { label: tr("Pemasukan", "Income"), value: rupiah(yIncome), note: tr("Sewa, biaya lain, potongan deposit", "Rent, other fees, deposits kept") },
          { label: tr("Pengeluaran", "Expenses"), value: rupiah(yOut), note: tr("Biaya operasional, komisi dan perbaikan", "Bills, commission and repairs") },
          { lead: true, label: tr("Bersih", "Net"), value: rupiah(yIncome - yOut), tone: yIncome - yOut >= 0 ? "good" : "alert" },
          {
            label: tr("Deposit dipegang", "Deposits held"),
            value: rupiah(heldTotal),
            note: tr("Uang penghuni, bukan pendapatan", "Tenants' money, not income"),
            href: heldTotal > 0 ? `/laporan?tahun=${year}#deposits` : undefined,
          },
        ]}
      />

      <Panel
        title={tr("Per bulan", "By month")}
        id="months"
        action={
          <span className="flex flex-wrap justify-end gap-2">
            <SavePicture picture={pic.months} />
            <Downloads year={year} month={month} monthLabel={shownMonth(month)} t={tr} />
          </span>
        }
      >
        <MonthChart months={months} selected={month} lang={lang} />
      </Panel>

      <Panel title={tr(`Pemasukan per kamar ${year}`, `Income per room ${year}`)} id="per-kamar" action={roomTotals.some((r) => r.amount > 0) && <SavePicture picture={pic.rooms} />}>
        <RoomIncomeChart rows={roomTotals} lang={lang} />
      </Panel>

      <Panel title={tr("Kamar terisi per bulan", "Rooms occupied per month")} id="hunian" action={occupancy.length > 0 && <SavePicture picture={pic.occupancy} />}>
        <OccupancyChart rows={occupancy} rentable={rentable} lang={lang} />
      </Panel>

      <Panel title={tr(`Kamar kosong ${year}`, `Empty rooms ${year}`)} id="kosong" action={empty.some((r) => r.days > 0) && <SavePicture picture={pic.empty} />}>
        <EmptyRoomsChart rows={empty} from={emptyFrom} to={until} off={stays.filter((r) => r.offList).map((r) => r.code)} lang={lang} />
      </Panel>

      <div className="grid gap-8 lg:grid-cols-2">
        <Panel
          title={tr("Tunggakan saat ini", "Current arrears")}
          id="arrears"
          action={<span className="font-display font-medium tabular-nums text-stone-900">{rupiah(arrears)}</span>}
        >
          {late.length === 0 ? (
            <EmptyState small pic="shield">{tr("Tidak ada tagihan yang terlambat.", "No late bills.")}</EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {late.map((r) => (
                <li key={r.id}>
                  <Link href={`/pembayaran/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <RoomBadge code={r.room_code} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-stone-900">{r.tenant_name}</span>
                      <span className="block truncate text-sm text-stone-600">{invoiceTitle(r, lang)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-display font-medium tabular-nums text-stone-900">{rupiah(r.remaining)}</span>
                      <StatusText label="Terlambat" daysLate={r.days_late} lang={lang} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={tr("Deposit dipegang", "Deposits held")}
          id="deposits"
          action={<span className="font-display font-medium tabular-nums text-stone-900">{rupiah(heldTotal)}</span>}
        >
          {held.length === 0 ? (
            <EmptyState small pic="safe">{tr("Belum ada deposit yang dibayar.", "No deposits paid yet.")}</EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {held.map((d) => (
                <li key={d.room + d.name} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <RoomBadge code={d.room} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-stone-900">{d.name}</span>
                    <span className="block text-sm text-stone-600">
                      {tr("Sejak", "Since")} {formatDate(d.since, lang)}
                    </span>
                  </span>
                  <span className="font-display font-medium tabular-nums text-stone-900">{rupiah(d.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-stone-100 px-4 py-3 text-xs text-stone-600 sm:px-5">
            {tr(
              "Dikembalikan saat penghuni keluar, dikurangi kerusakan. Yang dipotong baru dihitung sebagai pemasukan.",
              "Returned when the tenant moves out, minus damage. Only the part kept counts as income.",
            )}
          </p>
        </Panel>
      </div>
    </div>
  );
}
