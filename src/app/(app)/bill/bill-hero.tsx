import { rupiah } from "@/lib/format";
import type { ReactNode } from "react";

// The top of Bill Gedung: how much of the month is paid (a ring that
// fills up), the two totals, and the month as a strip with each bill's due
// day pinned on it, listed underneath in words.

export type StripBill = {
  id: string;
  name: string;
  category: string;
  dueDay: number | null;
  paid: boolean;
  late: boolean;
};

export function BillHero({
  nav,
  paidTotal,
  unpaidTotal,
  paidCount,
  count,
  missing,
  late,
  todayDay,
  daysInMonth,
  strip,
  monthShort,
  t,
  money = rupiah,
  brief = false,
}: {
  nav: ReactNode;
  paidTotal: number;
  unpaidTotal: number;
  paidCount: number;
  count: number;
  missing: number;
  late: boolean;
  todayDay: number | null;
  daysInMonth: number;
  strip: StripBill[];
  monthShort: string;
  t: (id: string, en: string) => string;
  // How amounts are written; the sample on the landing page blurs them.
  money?: (amount: number) => ReactNode;
  // Without the bills in words, where the same bills are listed right below.
  brief?: boolean;
}) {
  const allPaid = count > 0 && paidCount === count;
  // Share paid by amount when every bill has one, otherwise by count.
  const total = paidTotal + unpaidTotal;
  const share = count === 0 ? 0 : missing === 0 && total > 0 ? paidTotal / total : paidCount / count;
  const R = 34;
  const C = 2 * Math.PI * R;
  const pct = Math.round(share * 100);

  // Bills with a due day, in date order.
  const dated = strip.filter((b) => b.dueDay).sort((a, b) => a.dueDay! - b.dueDay!);
  const days = new Map<number, StripBill[]>();
  for (const b of dated) days.set(b.dueDay!, [...(days.get(b.dueDay!) ?? []), b]);
  // Position of a day along the strip, 0–100%.
  const at = (day: number) => (daysInMonth > 1 ? ((day - 1) / (daysInMonth - 1)) * 100 : 0);
  const ticks = [1, 8, 15, 22, daysInMonth];
  // Pins a few days apart would sit on top of each other on a phone, so
  // push them apart to at least GAP% (the list below gives exact dates).
  const GAP = 11;
  const pinAt = new Map<number, number>();
  {
    const keys = [...days.keys()];
    const pos = keys.map(at);
    for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + GAP);
    if (pos.length && pos[pos.length - 1] > 100) {
      pos[pos.length - 1] = 100;
      for (let i = pos.length - 2; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - GAP);
    }
    keys.forEach((k, i) => pinAt.set(k, Math.max(0, pos[i])));
  }
  const status = (b: StripBill) => {
    if (b.paid) return t("Lunas", "Paid");
    if (b.late) return t("Terlambat", "Late");
    if (todayDay === null) return t("Belum bayar", "Unpaid");
    const left = b.dueDay! - todayDay;
    return left === 0 ? t("Hari ini", "Today") : t(`${left} hari lagi`, `In ${left} day${left === 1 ? "" : "s"}`);
  };
  const tone = (b: StripBill) => (b.paid ? "paid" : b.late ? "late" : "open");

  return (
    <section className="slab overflow-hidden rounded-2xl bg-white text-stone-900">
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-5 py-2 sm:px-6">{nav}</div>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-5 px-5 py-6 sm:px-7">
        <div className="relative h-24 w-24 shrink-0" role="img" aria-label={t(`${pct}% tagihan sudah dibayar`, `${pct}% of bills paid`)}>
          <svg viewBox="0 0 80 80" className="h-24 w-24 -rotate-90" aria-hidden="true">
            <circle cx="40" cy="40" r={R} fill="none" strokeWidth="9" className="stroke-stone-100" />
            <circle
              cx="40"
              cy="40"
              r={R}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - share)}
              className={"transition-[stroke-dashoffset] duration-700 " + (allPaid ? "stroke-emerald-600" : late ? "stroke-red-500" : "stroke-gold-500")}
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
            {allPaid ? (
              <svg viewBox="0 0 24 24" className="h-9 w-9 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            ) : (
              <>
                <span className="font-display text-2xl font-bold tabular-nums leading-none">{paidCount}</span>
                <span className="text-xs text-stone-500">{t(`dari ${count}`, `of ${count}`)}</span>
              </>
            )}
          </span>
        </div>

        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-1 min-[420px]:grid-cols-2">
          <div>
            <dt className="text-sm text-stone-600">{t("Sudah dibayar", "Paid")}</dt>
            <dd className="font-display text-xl font-semibold tabular-nums text-emerald-700 sm:text-2xl">{money(paidTotal)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">{t("Belum dibayar", "Unpaid")}</dt>
            <dd className={"font-display text-xl font-semibold tabular-nums sm:text-2xl " + (late ? "text-red-700" : "text-stone-900")}>
              {money(unpaidTotal)}
            </dd>
          </div>
          <dd className="mt-1 text-sm text-stone-600 min-[420px]:col-span-2">
            {count === 0
              ? t("Belum ada tagihan bulan ini.", "No bills this month yet.")
              : allPaid
                ? t("Semua tagihan bulan ini lunas. Mantap!", "Every bill this month is paid. Nice work!")
                : missing > 0
                  ? t(`${missing} tagihan belum ada nominalnya.`, `${missing} bill${missing === 1 ? "" : "s"} without an amount yet.`)
                  : late
                    ? t("Ada tagihan yang lewat jatuh tempo.", "Some bills are past due.")
                    : t(`${count - paidCount} tagihan lagi sampai lunas semua.`, `${count - paidCount} more to go.`)}
          </dd>
        </dl>
      </div>

      {dated.length > 0 && (
        <div className="border-t border-stone-100 px-5 pb-6 pt-5 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-base text-stone-700">{t("Jatuh tempo bulan ini", "Due dates this month")}</h3>
            <p className="flex flex-wrap gap-x-3 text-xs text-stone-600" aria-hidden="true">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />{t("Lunas", "Paid")}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />{t("Terlambat", "Late")}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-white ring-2 ring-stone-400" />{t("Belum bayar", "Unpaid")}</span>
            </p>
          </div>

          {/* The month as a line: days gone by are filled in, today is the
              gold marker, each due day has a numbered pin. */}
          <div className={"relative mx-4 mt-14 " + (brief ? "mb-6" : "mb-10")} aria-hidden="true">
            <div className="h-2 rounded-full bg-stone-100" />
            {todayDay !== null && <div className="absolute left-0 top-0 h-2 rounded-full bg-stone-300" style={{ width: `${at(todayDay)}%` }} />}
            {todayDay !== null && (
              <div className="absolute -top-12 bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${at(todayDay)}%` }}>
                <span className="whitespace-nowrap rounded-full bg-gold-500 px-2 py-0.5 text-xs font-bold text-on-gold">{t(`Hari ini · ${todayDay}`, `Today · ${todayDay}`)}</span>
                <span className="w-0.5 flex-1 bg-gold-500" />
              </div>
            )}
            {[...days.entries()].map(([day, list]) => {
              const worst = list.some((b) => tone(b) === "late") ? "late" : list.every((b) => tone(b) === "paid") ? "paid" : "open";
              return (
                <span
                  key={day}
                  title={list.map((b) => `${b.name}: ${status(b)}`).join("\n")}
                  className={
                    "absolute top-1 z-10 flex h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums ring-2 " +
                    (worst === "paid" ? "bg-emerald-600 text-snow ring-white" : worst === "late" ? "bg-red-600 text-snow ring-white" : "bg-white text-stone-900 ring-stone-400")
                  }
                  style={{ left: `${pinAt.get(day) ?? at(day)}%` }}
                >
                  {day}
                </span>
              );
            })}
            {ticks.map((d) => (
              <span key={d} className="absolute top-5 -translate-x-1/2 text-xs tabular-nums text-stone-400" style={{ left: `${at(d)}%` }}>
                {d}
              </span>
            ))}
          </div>

          {/* The same bills in words, so nothing depends on reading the dots. */}
          <ul hidden={brief} className={brief ? undefined : "grid gap-x-8 gap-y-2.5 sm:grid-cols-2"}>
            {dated.map((b) => (
              <li key={b.id} className="flex min-w-0 items-center gap-3 text-sm">
                <span
                  className={
                    "flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums " +
                    (tone(b) === "paid" ? "bg-emerald-600 text-snow" : tone(b) === "late" ? "bg-red-600 text-snow" : "bg-white text-stone-900 ring-2 ring-stone-400")
                  }
                >
                  {b.dueDay}
                </span>
                <span className="min-w-0 flex-1 truncate text-stone-800">
                  {b.name} <span className="text-stone-500">· {b.dueDay} {monthShort}</span>
                </span>
                <span className={"shrink-0 text-xs font-semibold " + (tone(b) === "paid" ? "text-emerald-700" : tone(b) === "late" ? "text-red-700" : "text-stone-600")}>
                  {status(b)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
