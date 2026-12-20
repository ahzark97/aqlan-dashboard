import { locale, makeT, type Lang } from "@/lib/i18n-shared";
import Link from "next/link";
import { EmptyRow, Panel } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { CHART, type LedgerLine, type MonthTotals } from "@/lib/finance";


// Paired bars per month (income, expenses), one shared scale. The numbers
// sit next to the bars, so the chart doubles as its own table.
export function MonthChart({ months, selected, lang = "id" }: { months: MonthTotals[]; selected: string; lang?: Lang }) {
  const t = makeT(lang);
  const MONTH = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "short", timeZone: "UTC" });
  const monthName = (m: string) => MONTH.format(new Date(m.slice(0, 7) + "-01T00:00:00Z"));
  const max = Math.max(1, ...months.map((m) => Math.max(m.income + m.depositKept, m.bills + m.repairs)));
  const pct = (v: number) => `${Math.max(v > 0 ? 1.5 : 0, (v / max) * 100)}%`;
  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-stone-100 px-4 py-3 text-sm text-stone-700 sm:px-5">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART.income }} />
          {t("Pemasukan", "Income")}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART.expense }} />
          {t("Pengeluaran", "Expenses")}
        </span>
        <span className="text-stone-500">{t("Ketuk bulan untuk melihat rinciannya", "Tap a month to see its details")}</span>
      </div>
      <ul>
        {[...months].reverse().map((m) => {
          const key = m.month.slice(0, 7);
          const inc = m.income + m.depositKept;
          const out = m.bills + m.repairs;
          const on = key === selected;
          return (
            <li key={key}>
              <Link
                href={`/laporan?tahun=${key.slice(0, 4)}&bulan=${key}#detail`}
                aria-current={on ? "true" : undefined}
                className={
                  "grid grid-cols-[3rem_1fr_auto] items-center gap-x-3 px-4 py-2.5 hover:bg-stone-50 sm:grid-cols-[4rem_1fr_9rem] sm:px-5 " +
                  (on ? "bg-emerald-50/70" : "")
                }
              >
                <span className={"text-sm " + (on ? "font-bold text-emerald-800" : "font-semibold text-stone-700")}>
                  {SHORT.format(new Date(m.month + "T00:00:00Z"))}
                </span>
                <span className="space-y-[2px]" aria-hidden="true">
                  <span className="block h-2.5 rounded-r" style={{ width: pct(inc), background: CHART.income }} title={`${t("Pemasukan", "Income")} ${rupiah(inc)}`} />
                  <span className="block h-2.5 rounded-r" style={{ width: pct(out), background: CHART.expense }} title={`${t("Pengeluaran", "Expenses")} ${rupiah(out)}`} />
                </span>
                <span className="text-right text-xs leading-tight tabular-nums">
                  <span className="sr-only">
                    {monthName(m.month)}: {t("pemasukan", "income")} {rupiah(inc)}, {t("pengeluaran", "expenses")} {rupiah(out)}, {t("bersih", "net")}{" "}
                    {rupiah(m.net)}
                  </span>
                  <span aria-hidden="true" className="block text-stone-700">{rupiah(inc)}</span>
                  <span aria-hidden="true" className="block text-stone-500">{rupiah(out)}</span>
                  <span aria-hidden="true" className={"block font-semibold " + (m.net < 0 ? "text-red-700" : "text-stone-900")}>= {rupiah(m.net)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function LineList({ title, lines, empty, lang = "id" }: { title: string; lines: LedgerLine[]; empty: string; lang?: Lang }) {
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <Panel title={title} action={<span className="font-display font-extrabold tabular-nums text-stone-900">{rupiah(total)}</span>}>
      {lines.length === 0 ? (
        <EmptyRow>{empty}</EmptyRow>
      ) : (
        <ul className="divide-y divide-stone-100">
          {lines.map((l, i) => (
            <li key={i} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-stone-500">{formatDate(l.date, lang).replace(/ \d{4}$/, "")}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-stone-900">{l.category}</span>
                <span className="block text-sm text-stone-600">
                  {l.room && /^\d-\d+$/.test(l.room) ? `${lang === "en" ? "Room" : "Kamar"} ${l.room}, ` : l.room ? `${l.room}, ` : ""}
                  {l.description}
                </span>
              </span>
              <span className="shrink-0 font-display font-extrabold tabular-nums text-stone-900">{rupiah(l.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
