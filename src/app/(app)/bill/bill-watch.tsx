import { TrendingUp } from "lucide-react";
import { rupiah } from "@/lib/format";
import type { T } from "@/lib/i18n-shared";
import type { Watch } from "@/lib/bill-watch";

// Under a bill that is higher than usual: how much, and the last ones as small
// bars, so it is seen before it is read.
export function BillWatch({ watch: w, t }: { watch: Watch; t: T }) {
  const top = Math.max(...w.bars), high = w.kind === "high";
  return (
    <p className={"mt-2 flex w-fit max-w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm sm:ml-14 " + (high ? "bg-gold-50 text-gold-700 ring-1 ring-gold-200" : "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200")}>
      <span aria-hidden="true" className="flex h-6 shrink-0 items-end gap-0.5">
        {w.bars.map((v, i) => (
          <span key={i} className={"w-1.5 rounded-t-sm bg-current " + (i === w.bars.length - 1 ? "" : "opacity-35")} style={{ height: `${Math.max(12, Math.round((v / top) * 100))}%` }} />
        ))}
      </span>
      <span className="min-w-0 leading-snug">
        <span className="font-semibold">
          {high && <TrendingUp aria-hidden="true" className="mr-1 inline h-4 w-4 align-[-3px]" />}
          {high ? t(`${w.percent}% lebih tinggi dari biasanya`, `${w.percent}% higher than usual`) : t(`Naik ${w.percent}%, tapi wajar`, `Up ${w.percent}%, but that fits`)}
        </span>{" "}
        <span className="whitespace-nowrap text-xs sm:text-sm">
          {high ? t(`biasanya ${rupiah(w.usual)}`, `usually ${rupiah(w.usual)}`) : t(`kamar terisi ${w.was} → ${w.now}`, `rooms lived in ${w.was} → ${w.now}`)}
        </span>
      </span>
    </p>
  );
}
