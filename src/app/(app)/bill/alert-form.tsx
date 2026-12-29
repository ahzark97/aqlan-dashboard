"use client";

import { startTransition, useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { ALERT_CHOICES } from "@/lib/bill-watch";
import { saveBillAlert, type BillState } from "./actions";

// From how much higher a bill is pointed out. Saved with the tap.
export function AlertForm({ percent }: { percent: number }) {
  const t = useT();
  const [picked, setPicked] = useState(percent);
  const [state, save, saving] = useActionState(async (_: BillState, n: number) => {
    const r = await saveBillAlert(n);
    if (r.error) setPicked(percent);
    return r;
  }, { error: null } as BillState);
  return (
    <div className="space-y-2 px-4 py-4 sm:px-5">
      <p className="text-sm text-stone-600">{t("Beri tanda kalau tagihan rutin lebih tinggi dari biasanya, mulai dari:", "Point out a recurring bill that is higher than usual, from:")}</p>
      <div role="group" aria-label={t("Batas peringatan", "Warning limit")} className="grid grid-cols-4 gap-1 rounded-2xl bg-seg p-1 sm:max-w-md">
        {ALERT_CHOICES.map((n) => (
          <button key={n} type="button" aria-pressed={picked === n} disabled={saving} onClick={() => { setPicked(n); startTransition(() => save(n)); }}
            className={"min-h-11 rounded-xl px-2 text-sm font-semibold transition-colors " + (picked === n ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}>
            {n ? `${n}%` : t("Mati", "Off")}
          </button>
        ))}
      </div>
      <p className="text-xs text-stone-600">
        {t("Dibandingkan dengan 6 tagihan terakhir, mulai setelah ada 3. Listrik dan air juga dihitung per kamar terisi, jadi kos yang makin penuh tidak dianggap aneh.", "Compared with the last 6 bills, once there are 3. Power and water are also counted per occupied room, so a kos that fills up isn't called unusual.")}
      </p>
      <p role="status" className={"text-sm " + (state.error ? "text-red-700" : "text-emerald-800")}>{state.error ?? state.ok}</p>
    </div>
  );
}
