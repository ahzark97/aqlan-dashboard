import { rupiah } from "@/lib/format";
import type { ReactNode } from "react";

// The top of Bill Bulanan: how much of the month is paid (a ring that
// fills up), the two totals, and the month's bills in due-date order.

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
  strip,
  monthShort,
  t,
}: {
  nav: ReactNode;
  paidTotal: number;
  unpaidTotal: number;
  paidCount: number;
  count: number;
  missing: number;
  late: boolean;
  todayDay: number | null;
  strip: StripBill[];
  monthShort: string;
  t: (id: string, en: string) => string;
}) {
  const allPaid = count > 0 && paidCount === count;
  // Share paid by amount when every bill has one, otherwise by count.
  const total = paidTotal + unpaidTotal;
  const share = count === 0 ? 0 : missing === 0 && total > 0 ? paidTotal / total : paidCount / count;
  const R = 34;
  const C = 2 * Math.PI * R;
  const pct = Math.round(share * 100);

  // Bills with a due day, in date order, plus a "today" marker in place
  // when this is the current month.
  type Item = { kind: "bill"; bill: StripBill } | { kind: "today" };
  const dated = strip.filter((b) => b.dueDay).sort((a, b) => a.dueDay! - b.dueDay!);
  const timeline: Item[] = [];
  let placed = todayDay === null;
  for (const b of dated) {
    if (!placed && b.dueDay! > todayDay!) {
      timeline.push({ kind: "today" });
      placed = true;
    }
    timeline.push({ kind: "bill", bill: b });
  }
  if (!placed && dated.length) timeline.push({ kind: "today" });
  const status = (b: StripBill) => {
    if (b.paid) return t("Lunas", "Paid");
    if (b.late) return t("Terlambat", "Late");
    if (todayDay === null) return t("Belum bayar", "Unpaid");
    const left = b.dueDay! - todayDay;
    return left === 0 ? t("Jatuh tempo hari ini", "Due today") : t(`${left} hari lagi`, `In ${left} day${left === 1 ? "" : "s"}`);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-900">
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-5 py-2 sm:px-6">{nav}</div>

      <div className="flex flex-wrap items-center gap-x-8 gap-y-5 px-5 py-5 sm:px-6">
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
                <span className="font-display text-2xl font-extrabold tabular-nums leading-none">{paidCount}</span>
                <span className="text-xs text-stone-500">{t(`dari ${count}`, `of ${count}`)}</span>
              </>
            )}
          </span>
        </div>

        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-6 gap-y-1">
          <div>
            <dt className="text-sm text-stone-600">{t("Sudah dibayar", "Paid")}</dt>
            <dd className="font-display text-xl font-semibold tabular-nums text-emerald-700 sm:text-2xl">{rupiah(paidTotal)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">{t("Belum dibayar", "Unpaid")}</dt>
            <dd className={"font-display text-xl font-semibold tabular-nums sm:text-2xl " + (late ? "text-red-700" : "text-stone-900")}>
              {rupiah(unpaidTotal)}
            </dd>
          </div>
          <dd className="col-span-2 mt-1 text-sm text-stone-600">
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

      {timeline.length > 0 && (
        <div className="border-t border-stone-100 px-5 pb-5 pt-4 sm:px-6">
          <h3 className="mb-3 text-sm font-semibold text-stone-700">{t("Urutan jatuh tempo", "Due dates in order")}</h3>
          {/* One card per bill, in date order, with a "today" marker between
              what's behind and what's ahead. Scrolls sideways on a phone,
              wraps into rows on a computer. */}
          <ol className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {timeline.map((item) =>
              item.kind === "today" ? (
                <li key="today" className="flex shrink-0 snap-start flex-col items-center justify-center px-1" aria-label={t(`Hari ini, tanggal ${todayDay}`, `Today, day ${todayDay}`)}>
                  <span className="rounded-full bg-gold-500 px-2.5 py-1 text-xs font-bold text-on-gold">{t("Hari ini", "Today")}</span>
                  <span aria-hidden="true" className="mt-1 h-6 w-0.5 rounded-full bg-gold-500" />
                </li>
              ) : (
                <li
                  key={item.bill.id}
                  className={
                    "flex w-44 shrink-0 snap-start items-center gap-3 rounded-xl p-2.5 ring-1 sm:w-auto sm:min-w-44 " +
                    (item.bill.paid ? "bg-emerald-50/60 ring-emerald-200" : item.bill.late ? "bg-red-50 ring-red-200" : "bg-stone-50 ring-stone-200")
                  }
                >
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-white leading-none ring-1 ring-stone-200">
                    <span className="font-display text-lg font-extrabold tabular-nums">{item.bill.dueDay}</span>
                    <span className="text-xs font-semibold uppercase text-stone-500">{monthShort}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-stone-900">{item.bill.name}</span>
                    <span className={"block text-xs font-semibold " + (item.bill.paid ? "text-emerald-700" : item.bill.late ? "text-red-700" : "text-stone-600")}>
                      {status(item.bill)}
                    </span>
                  </span>
                </li>
              ),
            )}
          </ol>
        </div>
      )}
    </section>
  );
}
