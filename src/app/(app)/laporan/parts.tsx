import { locale, makeT, type Lang } from "@/lib/i18n-shared";
import Link from "next/link";
import { EmptyState, Panel } from "@/components/ledger";
import { SendFile } from "@/components/send-file";
import { formatDate, rupiah } from "@/lib/format";
import { CHART, OCCUPANCY, shade, type LedgerLine, type MonthTotals } from "@/lib/finance";


// Paired bars per month (income, expenses), one shared scale. The numbers
// sit next to the bars, so the chart doubles as its own table.
export function MonthChart({ months, selected, lang = "id" }: { months: MonthTotals[]; selected: string; lang?: Lang }) {
  const t = makeT(lang);
  const MONTH = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "short", timeZone: "UTC" });
  const monthName = (m: string) => MONTH.format(new Date(m.slice(0, 7) + "-01T00:00:00Z"));
  const max = Math.max(1, ...months.map((m) => Math.max(m.income + m.depositKept, m.bills + m.repairs)));
  const pct = (v: number) => `${Math.max(v > 0 ? 1.5 : 0, (v / max) * 100)}%`;
  // The year's best month (highest positive net) gets a star.
  const bestNet = Math.max(0, ...months.map((m) => m.net));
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
                  "grid grid-cols-[3.75rem_1fr_auto] items-center gap-x-3 px-4 py-2.5 hover:bg-stone-50 sm:grid-cols-[4rem_1fr_9rem] sm:px-5 " +
                  (on ? "bg-emerald-50/70" : "")
                }
              >
                <span className={"text-sm " + (on ? "font-bold text-emerald-800" : "font-semibold text-stone-700")}>
                  {SHORT.format(new Date(m.month + "T00:00:00Z"))}
                  {bestNet > 0 && m.net === bestNet && (
                    <span className="ml-1 text-gold-500" title={t("Bulan terbaik", "Best month")}>
                      ★<span className="sr-only">{t(", bulan terbaik", ", best month")}</span>
                    </span>
                  )}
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

export function LineList({ title, lines, empty, pic, lang = "id" }: { title: string; lines: LedgerLine[]; empty: string; pic: string; lang?: Lang }) {
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <Panel title={title} action={<span className="font-display font-medium tabular-nums text-stone-900">{rupiah(total)}</span>}>
      {lines.length === 0 ? (
        <EmptyState small pic={pic}>{empty}</EmptyState>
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
              <span className="shrink-0 font-display font-medium tabular-nums text-stone-900">{rupiah(l.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// Colours per kind of money. Each kind keeps its colour on both sides;
// rent is the income teal. Smaller kinds share a quiet gray, as "other".
const KIND_COLOR: Record<string, string> = {
  rent: "var(--color-chart-1)",
  guest_fee: "var(--color-chart-3)",
  deposit_kept: "var(--color-chart-5)",
  komisi: "var(--color-chart-4)",
  listrik_gedung: "var(--color-chart-2)",
  gaji_penjaga: "var(--color-chart-3)",
  internet: "var(--color-chart-5)",
};
const kindColor = (kind: string) => KIND_COLOR[kind] ?? "var(--color-stone-400)";

// One bar split by kind (biggest first) with a legend of amounts.
function Breakdown({ title, lines, lang }: { title: string; lines: LedgerLine[]; lang: Lang }) {
  const t = makeT(lang);
  const groups = new Map<string, { label: string; kind: string; amount: number }>();
  for (const l of lines) {
    const g = groups.get(l.category) ?? { label: l.category, kind: l.kind, amount: 0 };
    g.amount += l.amount;
    groups.set(l.category, g);
  }
  const list = [...groups.values()].sort((a, b) => b.amount - a.amount);
  const total = list.reduce((s, g) => s + g.amount, 0);
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-stone-700">{title}</p>
      {total === 0 ? (
        <p className="mt-2 text-sm text-stone-500">{t("Belum ada.", "Nothing yet.")}</p>
      ) : (
        <>
          <div className="mt-2 flex h-3 gap-[2px] overflow-hidden rounded-full" aria-hidden="true">
            {list.map((g) => (
              <span key={g.label} style={{ width: `${(g.amount / total) * 100}%`, background: kindColor(g.kind) }} title={`${g.label} ${rupiah(g.amount)}`} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {list.map((g) => (
              <li key={g.label} className="flex items-center gap-2 text-sm">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: kindColor(g.kind) }} />
                <span className="min-w-0 flex-1 truncate text-stone-700">{g.label}</span>
                <span className="tabular-nums text-stone-500">{Math.round((g.amount / total) * 100)}%</span>
                <span className="w-28 text-right font-semibold tabular-nums text-stone-900">{rupiah(g.amount)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// The chosen month at a glance: the net result, how it compares with the
// month before, a ribbon on the year's best month, and where money came
// from and went.
export function MonthHero({
  cur,
  prev,
  best,
  title,
  lines,
  lang = "id",
  action,
}: {
  cur: MonthTotals;
  prev: MonthTotals | null;
  best: boolean;
  title: string;
  lines: LedgerLine[];
  lang?: Lang;
  action?: React.ReactNode;
}) {
  const t = makeT(lang);
  const inc = cur.income + cur.depositKept;
  const out = cur.bills + cur.repairs;
  const delta = prev ? cur.net - prev.net : null;
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "long", timeZone: "UTC" });
  return (
    <section className="slab relative overflow-hidden rounded-2xl bg-white">
      {best && cur.net > 0 && (
        <span className="absolute right-0 top-0 rounded-bl-2xl bg-gold-500 px-3 py-1.5 text-xs font-bold text-on-gold">
          ★ {t("Bulan terbaik tahun ini", "Best month this year")}
        </span>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <h2 id="detail" className="text-lg">{title}</h2>
          <p className={"mt-1 font-display text-4xl font-semibold tabular-nums sm:text-5xl " + (cur.net < 0 ? "text-red-700" : "text-stone-900")}>
            {rupiah(cur.net)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-600">
            {t("bersih", "net")}
            {delta !== null && prev && (
              <span
                className={
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold " +
                  (delta >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")
                }
              >
                {delta >= 0 ? "▲" : "▼"} {rupiah(Math.abs(delta))} {t(`dari ${SHORT.format(new Date(prev.month + "T00:00:00Z"))}`, `vs ${SHORT.format(new Date(prev.month + "T00:00:00Z"))}`)}
              </span>
            )}
          </p>
        </div>
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-sm text-stone-600">{t("Masuk", "In")}</dt>
            <dd className="font-display text-xl font-semibold tabular-nums" style={{ color: CHART.income }}>{rupiah(inc)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">{t("Keluar", "Out")}</dt>
            <dd className="font-display text-xl font-semibold tabular-nums" style={{ color: CHART.expense }}>{rupiah(out)}</dd>
          </div>
        </dl>
      </div>
      <div className="grid gap-6 border-t border-stone-100 px-5 py-4 sm:px-6 md:grid-cols-2">
        <Breakdown title={t("Dari mana uang masuk", "Where money came from")} lines={lines.filter((l) => l.side === "in")} lang={lang} />
        <Breakdown title={t("Ke mana uang keluar", "Where money went")} lines={lines.filter((l) => l.side === "out")} lang={lang} />
      </div>
      {action && <div className="flex justify-end border-t border-stone-100 px-5 py-2 sm:px-6">{action}</div>}
    </section>
  );
}

// The reports as files: Excel to work with, PDF to send or print. On a phone
// each opens the share sheet (WhatsApp, email); on a computer it downloads.
export function Downloads({
  year,
  month,
  monthLabel,
  t,
}: {
  year: number;
  month: string;
  monthLabel: string;
  t: (id: string, en: string) => string;
}) {
  const files: { href: string; label: string; note: string }[] = [
    { href: `/laporan/unduh?tahun=${year}`, label: t(`Rincian ${year}`, `All lines, ${year}`), note: t("Setiap uang masuk dan keluar, dengan saldo berjalan", "Every money line, with a running balance") },
    { href: `/laporan/unduh?tahun=${year}&bulan=${month}`, label: t(`Rincian ${monthLabel}`, `All lines, ${monthLabel}`), note: t("Sama, untuk bulan yang dipilih saja", "The same, for the chosen month only") },
    { href: `/laporan/unduh?tahun=${year}&jenis=ringkasan`, label: t(`Ringkasan per bulan ${year}`, `Monthly summary, ${year}`), note: t("Satu baris per bulan: masuk, keluar, bersih", "One row per month: in, out, net") },
    { href: `/laporan/unduh?tahun=${year}&jenis=deposit`, label: t(`Deposit ${year}`, `Deposits, ${year}`), note: t("Diterima, dikembalikan, dipotong, dan yang masih dipegang", "Received, returned, kept, and still held") },
    { href: `/laporan/unduh?jenis=tunggakan`, label: t("Tunggakan saat ini", "Current arrears"), note: t("Tagihan yang sudah lewat jatuh tempo", "Bills past their due date") },
  ];
  return (
    <details className="group relative">
      <summary className="key key-plain key-small inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
        {t("Unduh atau kirim", "Download or send")}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-stone-200">
        <ul className="divide-y divide-stone-100">
          {files.map((f) => (
            <li key={f.href}>
              <div className="px-4 py-3">
                <p className="text-sm font-semibold text-stone-900">{f.label}</p>
                <p className="text-xs text-stone-600">{f.note}</p>
                <div className="mt-2 flex gap-2">
                  {[["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => (
                    <SendFile key={format} href={`${f.href}&format=${format}`} label={label} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold" />
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="border-t border-stone-100 bg-stone-50 px-4 py-2.5 text-xs text-stone-600">
          {t("Excel untuk diolah lagi, terbuka juga di Google Sheets. PDF untuk dikirim atau dicetak.", "Excel to work with, also opens in Google Sheets. PDF to send or print.")}
        </p>
      </div>
    </details>
  );
}

// This year's income per room, highest first: which rooms earn and which
// sat empty. One series, so no legend; the amount sits beside each bar.
export function RoomIncomeChart({ rows, lang = "id" }: { rows: { code: string; floor: number; amount: number; offList: boolean }[]; lang?: Lang }) {
  const t = makeT(lang);
  const rented = rows.filter((r) => !r.offList);
  const sorted = [...rented].sort((a, b) => b.amount - a.amount || a.code.localeCompare(b.code));
  const max = Math.max(1, ...sorted.map((r) => r.amount));
  const avg = rented.length ? Math.round(rented.reduce((s, r) => s + r.amount, 0) / rented.length) : 0;
  const pct = (v: number) => `${Math.max(v > 0 ? 1.5 : 0, (v / max) * 100)}%`;
  if (!sorted.some((r) => r.amount > 0)) {
    return <EmptyState small pic="profit">{t("Belum ada pemasukan tahun ini.", "No income this year yet.")}</EmptyState>;
  }
  return (
    <div>
      <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-700 sm:px-5">
        {t(`Rata-rata ${rupiah(avg)} per kamar. Warna makin pekat, makin besar. Garis tipis = rata-rata.`, `Average ${rupiah(avg)} per room. Stronger color earns more. Thin line = average.`)}
      </p>
      <ul>
        {sorted.map((r) => (
          <li key={r.code}>
            <Link
              href={`/kamar/${r.code}`}
              className="grid grid-cols-[3rem_1fr_7.5rem] items-center gap-x-3 px-4 py-2 hover:bg-stone-50 sm:px-5"
              title={`${t("Kamar", "Room")} ${r.code}: ${rupiah(r.amount)}`}
            >
              <span className="text-sm font-semibold text-stone-700">{r.code}</span>
              <span className="relative block h-3" aria-hidden="true">
                <span className="absolute inset-y-0 left-0 rounded-r" style={{ width: pct(r.amount), background: shade(CHART.income, r.amount / max) }} />
                <span className="absolute -inset-y-1 w-px bg-stone-400" style={{ left: `${(avg / max) * 100}%` }} />
              </span>
              <span className={"text-right text-sm tabular-nums " + (r.amount ? "text-stone-900" : "text-stone-500")}>
                {r.amount ? rupiah(r.amount) : t("belum ada", "none yet")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.some((r) => r.offList) && (
        <p className="px-4 pb-3 pt-1 text-xs text-stone-500 sm:px-5">
          {t("Tidak dihitung (tidak disewakan): ", "Not counted (not for rent): ")}
          {rows.filter((r) => r.offList).map((r) => r.code).join(", ")}
        </p>
      )}
    </div>
  );
}

// Rooms lived in each month out of the rooms for rent. Empty rooms are the
// biggest lost income, so the gap to full is what this shows.
export function OccupancyChart({ rows, rentable, lang = "id" }: { rows: { month: string; occupied: number }[]; rentable: number; lang?: Lang }) {
  const t = makeT(lang);
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "short", timeZone: "UTC" });
  const total = Math.max(1, rentable);
  if (rows.length === 0) return <EmptyState small pic="rooms">{t("Belum ada data.", "No data yet.")}</EmptyState>;
  return (
    <div>
      <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-700 sm:px-5">
        {t(`Dari ${rentable} kamar yang disewakan. Kamar dihitung terisi kalau ada penghuni di bulan itu. Warna makin pekat, makin penuh.`, `Out of ${rentable} rooms for rent. A room counts if someone lived there that month. Stronger color is fuller.`)}
      </p>
      <ul>
        {[...rows].reverse().map((r) => {
          const pct = Math.round((r.occupied / total) * 100);
          return (
            <li key={r.month} className="grid grid-cols-[3.75rem_1fr_7.5rem] items-center gap-x-3 px-4 py-2.5 sm:px-5" title={`${r.occupied}/${rentable}`}>
              <span className="text-sm font-semibold text-stone-700">{SHORT.format(new Date(r.month + "T00:00:00Z"))}</span>
              <span className="relative block h-3 rounded-r bg-stone-100" aria-hidden="true">
                <span className="absolute inset-y-0 left-0 rounded-r" style={{ width: `${Math.max(r.occupied ? 1.5 : 0, pct)}%`, background: shade(OCCUPANCY, pct / 100) }} />
              </span>
              <span className="text-right text-sm tabular-nums text-stone-900">
                {r.occupied}/{rentable} <span className="text-stone-500">· {pct}%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
