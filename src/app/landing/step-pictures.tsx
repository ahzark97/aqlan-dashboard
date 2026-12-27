import { Check } from "lucide-react";
import type { ReactNode } from "react";
import type { T } from "@/lib/i18n-shared";

// A small, still piece of the app for each of the four steps, made with the
// same colours as the app itself. Decoration: the words beside it say it all.
const ROOMS = ["2-1", "2-2", "2-3", "1-1", "1-2", "1-3"];

export function StepPicture({ step, t }: { step: number; t: T }) {
  const pictures: ReactNode[] = [
    // 1. the kos: rooms in a house
    <div key="rooms" className="w-full max-w-44">
      <span className="mx-auto block h-3 w-[88%] rounded-t-lg bg-map-roof sm:h-4" />
      <span className="grid grid-cols-3 gap-1 rounded-b-lg bg-white p-1.5 shadow-sm ring-1 ring-stone-200 sm:gap-1.5 sm:p-2">
        {ROOMS.map((r, i) => (
          <span key={r} className={"grid h-6 place-items-center rounded font-display text-[0.6875rem] font-bold sm:h-8 sm:text-xs " + (i === 2 || i === 3 ? "border border-dashed border-tile-empty-edge bg-tile-empty text-tile-empty-ink" : "bg-tile-occupied text-tile-occupied-ink")}>{r}</span>
        ))}
      </span>
    </div>,
    // 2. a tenant, papers checked
    <div key="tenant" className="w-full max-w-48 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-stone-200 sm:p-3">
      <span className="flex items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 font-display text-xs font-bold text-emerald-800 sm:h-9 sm:w-9 sm:text-sm">R</span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-xs font-semibold text-stone-900 sm:text-sm">Rina<span className="max-sm:hidden"> Sari</span></span>
          <span className="block truncate text-[0.6875rem] text-stone-600 sm:text-xs">{t("Kamar 2-1", "Room 2-1")}</span>
        </span>
      </span>
      <span className="mt-2 flex flex-wrap gap-1 sm:mt-2.5">
        {["KTP", "Deposit"].map((x) => (
          <span key={x} className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 max-sm:last:hidden px-1.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-800 sm:gap-1 sm:px-2 sm:text-xs"><Check className="h-3 w-3" strokeWidth={3} />{x}</span>
        ))}
      </span>
    </div>,
    // 3. the bill on WhatsApp, and paid
    <div key="bill" className="w-full max-w-48">
      <span className="block rounded-xl rounded-tr-sm bg-wa-bubble px-2.5 py-2 text-[0.6875rem] leading-snug text-wa-ink shadow-sm sm:px-3 sm:py-2.5 sm:text-xs">
        {t("Halo Kak Rina, sewa kamar 2-1", "Hi Rina, rent for room 2-1")}
        <span className="block font-bold tabular-nums">Rp1.500.000</span>
      </span>
      <span className="mt-1.5 flex w-fit items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[0.6875rem] font-bold text-cream sm:mt-2 sm:px-2.5 sm:py-1 sm:text-xs"><Check className="h-3 w-3" strokeWidth={3} />{t("Lunas", "Paid")}</span>
    </div>,
    // 4. what is left after costs
    <div key="profit" className="w-full max-w-48 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-stone-200 sm:p-3">
      {([[t("Sewa", "Rent"), "w-full bg-emerald-600"], [t("Biaya", "Costs"), "w-[38%] bg-gold-500"], [t("Untung", "Profit"), "w-[62%] bg-brand"]] as const).map(([label, bar]) => (
        <span key={label} className="mt-1.5 block first:mt-0">
          <span className="block text-[0.6875rem] font-semibold leading-tight text-stone-600 sm:text-xs">{label}</span>
          <span className="mt-0.5 block h-1.5 rounded-full bg-stone-100 sm:h-2"><span className={"block h-full rounded-full " + bar} /></span>
        </span>
      ))}
    </div>,
  ];
  return <div aria-hidden="true" className="grid h-28 place-items-center rounded-xl bg-emerald-50 p-2.5 sm:h-36 sm:p-4">{pictures[step]}</div>;
}
