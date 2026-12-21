import { BILL_DOT } from "@/components/ledger";
import { rupiah } from "@/lib/format";
import type { ReactNode } from "react";

// The top of Bill Bulanan: how much of the month is paid (a ring that
// fills up), the two totals, and a strip of the month's days with a dot on
// each bill's due day.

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
  daysInMonth,
  todayDay,
  strip,
  t,
}: {
  nav: ReactNode;
  paidTotal: number;
  unpaidTotal: number;
  paidCount: number;
  count: number;
  missing: number;
  late: boolean;
  daysInMonth: number;
  todayDay: number | null;
  strip: StripBill[];
  t: (id: string, en: string) => string;
}) {
  const allPaid = count > 0 && paidCount === count;
  // Share paid by amount when every bill has one, otherwise by count.
  const total = paidTotal + unpaidTotal;
  const share = count === 0 ? 0 : missing === 0 && total > 0 ? paidTotal / total : paidCount / count;
  const R = 34;
  const C = 2 * Math.PI * R;
  const pct = Math.round(share * 100);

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

      {strip.some((b) => b.dueDay) && (
        <div className="border-t border-stone-100 px-5 pb-4 pt-3 sm:px-6">
          <p className="mb-2 text-xs font-semibold text-stone-500">{t("Jatuh tempo bulan ini", "Due dates this month")}</p>
          <ol className="relative flex h-10 items-end gap-[2px]" aria-label={t("Tanggal jatuh tempo", "Due dates")}>
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const due = strip.filter((b) => b.dueDay === day);
              const isToday = day === todayDay;
              return (
                <li key={day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5">
                  {due.map((b) => (
                    <span
                      key={b.id}
                      title={`${b.name} · ${day}`}
                      className={
                        "h-2.5 w-2.5 rounded-full ring-2 ring-white " +
                        (b.paid ? "bg-emerald-600" : b.late ? "bg-red-600" : BILL_DOT[b.category] ?? BILL_DOT.lainnya)
                      }
                    >
                      <span className="sr-only">
                        {b.name}, {t("tanggal", "day")} {day}, {b.paid ? t("lunas", "paid") : b.late ? t("terlambat", "late") : t("belum bayar", "unpaid")}
                      </span>
                    </span>
                  ))}
                  <span
                    aria-hidden="true"
                    className={
                      "w-full rounded-full " +
                      (isToday ? "h-2 bg-gold-500" : due.length ? "h-1.5 bg-stone-300" : "h-1 bg-stone-100")
                    }
                  />
                </li>
              );
            })}
          </ol>
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-stone-500" aria-hidden="true">
            <span>1</span>
            {todayDay && <span className="font-semibold text-gold-700">{t(`Hari ini, ${todayDay}`, `Today, ${todayDay}`)}</span>}
            <span>{daysInMonth}</span>
          </div>
        </div>
      )}
    </section>
  );
}
