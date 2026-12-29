import { pageT } from "@/lib/i18n";
import { locale, type Lang } from "@/lib/i18n-shared";
import Link from "next/link";
import { EmptyState, Panel } from "@/components/ledger";
import { SendFile } from "@/components/send-file";
import type { Picture } from "@/components/chart-picture";
import type { EmptyRoom } from "@/lib/empty-rooms";
import { formatDate, rupiah } from "@/lib/format";
import { CHART, OCCUPANCY, shade, type LedgerLine, type MonthTotals } from "@/lib/finance";


// Paired bars per month (income, expenses), one shared scale. The numbers
// sit next to the bars, so the chart doubles as its own table.
export function MonthChart({ months, selected, lang = "id" }: { months: MonthTotals[]; selected: string; lang?: Lang }) {
  const t = pageT(lang);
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
                  {l.room && /\d/.test(l.room) ? `${pageT(lang)("Kamar", "Room")} ${l.room}, ` : l.room ? `${l.room}, ` : ""}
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
  day_rent: "var(--color-chart-4)",
  deposit_kept: "var(--color-chart-5)",
  komisi: "var(--color-chart-4)",
  listrik_gedung: "var(--color-chart-2)",
  gaji_penjaga: "var(--color-chart-3)",
  internet: "var(--color-chart-5)",
};
const kindColor = (kind: string) => KIND_COLOR[kind] ?? "var(--color-stone-400)";

// One bar split by kind (biggest first) with a legend of amounts.
function Breakdown({ title, lines, lang }: { title: string; lines: LedgerLine[]; lang: Lang }) {
  const t = pageT(lang);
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
  now,
  nav,
  lines,
  lang = "id",
  action,
}: {
  cur: MonthTotals;
  prev: MonthTotals | null;
  best: boolean;
  title: string;
  now: boolean; // this month, still running
  nav: React.ReactNode; // to other months
  lines: LedgerLine[];
  lang?: Lang;
  action?: React.ReactNode;
}) {
  const t = pageT(lang);
  const inc = cur.income + cur.depositKept;
  const out = cur.bills + cur.repairs;
  const delta = prev ? cur.net - prev.net : null;
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "long", timeZone: "UTC" });
  return (
    <section className={"slab relative overflow-hidden rounded-2xl bg-white" + (now ? " slab-on" : "")}>
      <div className={"flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-stone-100 px-5 py-2.5 sm:px-6" + (now ? " tint-card" : "")}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 id="detail" className="text-xl first-letter:uppercase">{title}</h2>
          {now && <span className="rounded-full bg-gold-500 px-2.5 py-1 text-xs font-bold text-on-gold">{t("Bulan ini", "This month")}</span>}
          {best && cur.net > 0 && <span className="rounded-full bg-gold-100 px-2.5 py-1 text-xs font-bold text-gold-700">★ {t("Terbaik tahun ini", "Best this year")}</span>}
        </div>
        {nav}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <p className={"font-display text-4xl font-semibold tabular-nums sm:text-5xl " + (cur.net < 0 ? "text-red-700" : "text-stone-900")}>
            {rupiah(cur.net)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-600">
            {now ? t("bersih sejauh ini", "net so far") : t("bersih", "net")}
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
      {action && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 px-5 py-2 sm:px-6">{action}</div>}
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
    { href: `/laporan/unduh?tahun=${year}&jenis=kamar`, label: t(`Kamar ${year}`, `Rooms, ${year}`), note: t("Pemasukan, hari kosong, dan sewa terlewat per kamar", "Income, empty days and lost rent per room") },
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
      <div className="absolute right-0 z-20 mt-2 w-[26rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-stone-200">
        <ul className="divide-y divide-stone-100">
          {files.map((f) => (
            <li key={f.href}>
              <div className="flex items-center gap-3 py-2 pl-4 pr-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-stone-900">{f.label}</p>
                  <p className="text-xs text-stone-600">{f.note}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {[["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => (
                    <SendFile key={format} href={`${f.href}&format=${format}`} label={label} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-semibold" />
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="border-t border-stone-100 bg-stone-50 px-4 py-2.5 text-xs text-stone-600">
          {t("Excel untuk diolah lagi, terbuka juga di Google Sheets. PDF untuk dikirim atau dicetak. Tiap grafik juga bisa disimpan sebagai gambar.", "Excel to work with, also opens in Google Sheets. PDF to send or print. Each chart can be saved as a picture too.")}
        </p>
      </div>
    </details>
  );
}

// This year's income per room, highest first: which rooms earn and which
// sat empty. One series, so no legend; the amount sits beside each bar.
export function RoomIncomeChart({ rows, lang = "id" }: { rows: { code: string; floor: number; amount: number; offList: boolean }[]; lang?: Lang }) {
  const t = pageT(lang);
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
  const t = pageT(lang);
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

// Which rooms stood empty, and when: one strip per room over the year, so a
// long gap or a slow changeover is easy to spot. Biggest loss first.
export function EmptyRoomsChart({ rows, from, to, off, lang = "id" }: { rows: EmptyRoom[]; from: string; to: string; off: string[]; lang?: Lang }) {
  const t = pageT(lang);
  const lost = rows.reduce((s, r) => s + r.lost, 0), days = rows.reduce((s, r) => s + r.days, 0);
  const empty = rows.filter((r) => r.days > 0), full = rows.filter((r) => !r.days).map((r) => r.code).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const count = days.toLocaleString(locale(lang));
  const line = "px-4 text-xs text-stone-500 sm:px-5";
  if (rows.length === 0) return <EmptyState small pic="rooms">{t("Belum ada data.", "No data yet.")}</EmptyState>;
  return (
    <div className="pb-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 pb-3 pt-4 sm:px-5">
        <div>
          <p className="font-display text-3xl font-semibold tabular-nums text-stone-900">{lost ? "± " : ""}{rupiah(lost)}</p>
          <p className="mt-0.5 text-sm text-stone-600">
            {days ? t(`sewa yang terlewat dari ${count} hari kamar kosong`, `rent missed over ${count} empty room days`) : t("Tidak ada kamar yang sempat kosong.", "No room stood empty.")}
          </p>
        </div>
        {empty.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-700">
            {[[LIVED, t("Terisi", "Lived in")], [EMPTY, t("Kosong", "Empty")]].map(([color, label]) => (
              <span key={label} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
                {label}
              </span>
            ))}
          </p>
        )}
      </div>
      {empty.length > 0 && (
        <>
          <div aria-hidden="true" className="grid grid-cols-[3rem_1fr_7rem] gap-x-3 px-4 text-xs text-stone-500 sm:px-5">
            <span className="relative col-start-2 block h-5">
              {monthTicks(from, to, lang).map((m, i, all) => (
                <span key={m.at} className={"absolute top-0 " + (all.length > 6 && i % 2 ? "hidden sm:inline" : "")} style={{ left: `${m.at * 100}%` }}>{m.label}</span>
              ))}
            </span>
          </div>
          <ul>
            {empty.map((r) => (
              <li key={r.code}>
                <Link href={`/kamar/${r.code}`} className="grid grid-cols-[3rem_1fr_7rem] items-center gap-x-3 px-4 py-2 hover:bg-stone-50 sm:px-5">
                  <span className="text-sm font-semibold text-stone-700">{r.code}</span>
                  <span className="relative block h-4 overflow-hidden rounded bg-stone-100" aria-hidden="true">
                    <span className="absolute inset-y-0 right-0" style={{ left: `${share(r.since, from, to) * 100}%`, background: LIVED }} />
                    {r.gaps.map((g) => (
                      <span
                        key={g.from}
                        title={`${formatDate(g.from, lang)} – ${formatDate(g.to, lang)}`}
                        className="absolute inset-y-0 min-w-[3px] border-x border-white"
                        style={{ left: `${share(g.from, from, to) * 100}%`, width: `${(share(g.to, from, to, 1) - share(g.from, from, to)) * 100}%`, background: EMPTY }}
                      />
                    ))}
                  </span>
                  <span className="text-right text-sm leading-tight tabular-nums">
                    <span className="block font-semibold text-stone-900">{rupiah(r.lost)}</span>
                    <span className="block text-xs text-stone-600">
                      {t(`${r.days} hari`, `${r.days} day${r.days === 1 ? "" : "s"}`)}
                      {r.now && <span className="font-semibold text-red-700">{t(", kosong", ", empty")}</span>}
                    </span>
                    <span className="sr-only">{r.gaps.map((g) => `${formatDate(g.from, lang)} – ${formatDate(g.to, lang)}`).join(", ")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="space-y-1 pt-2">
        {full.length > 0 && <p className={line}>{t("Selalu terisi: ", "Never empty: ")}{full.join(", ")}</p>}
        {off.length > 0 && <p className={line}>{t("Tidak dihitung (tidak disewakan sekarang): ", "Not counted (not for rent now): ")}{off.join(", ")}</p>}
        <p className={line}>{t(EMPTY_NOTE[0], EMPTY_NOTE[1])}</p>
      </div>
    </div>
  );
}

const EMPTY = "var(--color-chart-4)", LIVED = shade(OCCUPANCY, 0.25);
const EMPTY_NOTE = [
  "Perkiraan: harga sewa sebulan ÷ 30 × hari kosong. Harga sewa: yang dibayar penghuni sekarang, atau harga kamar kalau kosong. Hari sebelum kamar dicatat di Kozin tidak dihitung.",
  "An estimate: monthly rent ÷ 30 × empty days. The rent is what the current tenant pays, or the room's price when empty. Days before the room was recorded in Kozin don't count.",
] as const;

// Where a day sits in the period, 0 to 1. plus 1: the end of that day.
function share(day: string, from: string, to: string, plus = 0) {
  const n = (d: string) => Date.parse(d + "T00:00:00Z") / 86_400_000;
  return Math.max(0, Math.min(1, (n(day) + plus - n(from)) / (n(to) + 1 - n(from))));
}
function monthTicks(from: string, to: string, lang: Lang) {
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "short", timeZone: "UTC" });
  const out: { at: number; label: string }[] = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); ) {
    out.push({ at: share(`${m}-01`, from, to), label: SHORT.format(new Date(`${m}-01T00:00:00Z`)) });
    const d = new Date(`${m}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + 1);
    m = d.toISOString().slice(0, 7);
  }
  return out;
}

// The same charts as pictures (see chart-picture.tsx): fixed light colours,
// because the picture is always on white.
const P = { in: "#008f88", out: "#d97a1f", rooms: "#1a609e", empty: "#883136", lived: "#a9c3da" };
const bar = (v: number, max: number, color: string) => [{ from: 0, to: max > 0 ? v / max : 0, color }];

export function pictures({
  kos, year, months, title, lines, cur, rooms, occupancy, rentable, empty, from, to, lang,
}: {
  kos: string; year: number; months: MonthTotals[]; title: string; lines: LedgerLine[]; cur: MonthTotals;
  rooms: { code: string; amount: number; offList: boolean }[]; occupancy: { month: string; occupied: number }[]; rentable: number;
  empty: EmptyRoom[]; from: string; to: string; lang: Lang;
}): Record<"months" | "month" | "rooms" | "occupancy" | "empty", Picture> {
  const t = pageT(lang);
  const SHORT = new Intl.DateTimeFormat(locale(lang), { month: "short", timeZone: "UTC" });
  const month = (m: string) => SHORT.format(new Date(m + "T00:00:00Z"));
  const legend = [{ label: t("Pemasukan", "Income"), color: P.in }, { label: t("Pengeluaran", "Expenses"), color: P.out }];
  const both = months.map((m) => [m.income + m.depositKept, m.bills + m.repairs]);
  const top = Math.max(...both.flat(), 1);
  const groups = new Map<string, { label: string; side: "in" | "out"; amount: number }>();
  for (const l of lines) {
    const g = groups.get(l.side + l.category) ?? { label: l.category, side: l.side, amount: 0 };
    g.amount += l.amount;
    groups.set(l.side + l.category, g);
  }
  const kinds = [...groups.values()].sort((a, b) => a.side.localeCompare(b.side) || b.amount - a.amount);
  const most = Math.max(...kinds.map((k) => k.amount), 1);
  const rented = rooms.filter((r) => !r.offList).sort((a, b) => b.amount - a.amount || a.code.localeCompare(b.code));
  const best = Math.max(...rented.map((r) => r.amount), 1);
  const gaps = empty.filter((r) => r.days > 0);
  const days = empty.reduce((s, r) => s + r.days, 0).toLocaleString(locale(lang));
  return {
    months: {
      file: `kozin-per-bulan-${year}`,
      title: t(`Pemasukan dan pengeluaran ${year}`, `Income and expenses ${year}`),
      sub: `${kos}. ${t("Bersih", "Net")} ${rupiah(months.reduce((s, m) => s + m.net, 0))}`,
      legend,
      rows: months.map((m, i) => ({ label: month(m.month), bars: [bar(both[i][0], top, P.in), bar(both[i][1], top, P.out)], right: [`${t("Bersih", "Net")} ${rupiah(m.net)}`, `${rupiah(both[i][0])} / ${rupiah(both[i][1])}`] })),
    },
    month: {
      file: `kozin-rincian-${cur.month.slice(0, 7)}`,
      title,
      sub: `${kos}. ${t("Masuk", "In")} ${rupiah(cur.income + cur.depositKept)}, ${t("keluar", "out")} ${rupiah(cur.bills + cur.repairs)}, ${t("bersih", "net")} ${rupiah(cur.net)}`,
      legend,
      rows: kinds.map((k) => ({ label: k.label, bars: [bar(k.amount, most, P[k.side])], right: [rupiah(k.amount)] })),
    },
    rooms: {
      file: `kozin-per-kamar-${year}`,
      title: t(`Pemasukan per kamar ${year}`, `Income per room ${year}`),
      sub: `${kos}. ${t("Rata-rata", "Average")} ${rupiah(rented.length ? Math.round(rented.reduce((s, r) => s + r.amount, 0) / rented.length) : 0)} ${t("per kamar", "per room")}`,
      rows: rented.map((r) => ({ label: r.code, bars: [bar(r.amount, best, P.in)], right: [rupiah(r.amount)] })),
    },
    occupancy: {
      file: `kozin-kamar-terisi-${year}`,
      title: t(`Kamar terisi per bulan ${year}`, `Rooms occupied per month ${year}`),
      sub: `${kos}. ${t(`Dari ${rentable} kamar yang disewakan`, `Out of ${rentable} rooms for rent`)}`,
      rows: occupancy.map((o) => ({ label: month(o.month), bars: [bar(o.occupied, Math.max(1, rentable), P.rooms)], right: [`${o.occupied}/${rentable}`] })),
    },
    empty: {
      file: `kozin-kamar-kosong-${year}`,
      title: t(`Kamar kosong ${year}: ± ${rupiah(empty.reduce((s, r) => s + r.lost, 0))} terlewat`, `Empty rooms ${year}: ± ${rupiah(empty.reduce((s, r) => s + r.lost, 0))} missed`),
      sub: `${kos}. ${t(`${days} hari kamar kosong`, `${days} empty room days`)}`,
      legend: [{ label: t("Terisi", "Lived in"), color: P.lived }, { label: t("Kosong", "Empty"), color: P.empty }],
      ticks: monthTicks(from, to, lang),
      rows: gaps.map((r) => ({
        label: r.code,
        bars: [[{ from: share(r.since, from, to), to: 1, color: P.lived }, ...r.gaps.map((g) => ({ from: share(g.from, from, to), to: share(g.to, from, to, 1), color: P.empty }))]],
        right: [rupiah(r.lost), t(`${r.days} hari`, `${r.days} days`)],
      })),
      note: t(EMPTY_NOTE[0], EMPTY_NOTE[1]),
    },
  };
}
