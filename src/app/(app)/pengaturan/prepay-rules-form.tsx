"use client";

import { useActionState, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { savePrepayRules, type PrepayRulesState } from "./actions";

export type PrepayRule = { months: number; kind: "percent" | "amount"; value: number };

// Owner only: "bayar N bulan sekaligus" discounts, three small cards.
export function PrepayRulesForm({ rules }: { rules: PrepayRule[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePrepayRules, { ok: null, error: null } as PrepayRulesState);
  const [kinds, setKinds] = useState<Record<number, string>>(
    Object.fromEntries([3, 6, 12].map((m) => [m, rules.find((r) => r.months === m)?.kind ?? "percent"])),
  );

  return (
    <section id="bayar-di-muka" className="scroll-mt-6 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cat-pay text-cat-pay-ink">
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base">{t("Potongan bayar di muka", "Prepay discounts")}</h2>
          <p className="text-xs text-stone-600">{t("Kosongkan kalau tidak ada. Uang di muka tidak dikembalikan.", "Leave empty for none. Prepaid money isn't refunded.")}</p>
        </div>
      </div>
      <form action={action} className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[3, 6, 12].map((m) => {
            const rule = rules.find((r) => r.months === m);
            const pct = kinds[m] === "percent";
            return (
              <div key={m} className="space-y-2 rounded-xl bg-stone-50 p-2.5 ring-1 ring-stone-200">
                <p className="font-display text-lg font-extrabold text-stone-900">
                  {m} <span className="text-xs font-semibold text-stone-500">{t("bln", "mo")}</span>
                </p>
                <div className="flex items-center rounded-lg bg-white ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-emerald-600">
                  <span className="pl-2 text-sm text-stone-500">−</span>
                  <input
                    name={`value_${m}`}
                    inputMode="numeric"
                    defaultValue={rule ? String(rule.value) : ""}
                    placeholder={t("tidak ada", "none")}
                    aria-label={t(`Potongan ${m} bulan`, `${m}-month discount`)}
                    className="min-h-10 w-full min-w-0 bg-transparent px-1 text-sm font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-stone-400"
                  />
                </div>
                <div role="radiogroup" aria-label={t("Satuan", "Unit")} className="flex rounded-md bg-white p-0.5 ring-1 ring-stone-200">
                  {(["percent", "amount"] as const).map((k) => (
                    <label key={k} className="flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded text-xs font-semibold text-stone-500 has-checked:bg-brand has-checked:text-cream">
                      <input type="radio" name={`kind_${m}`} value={k} checked={kinds[m] === k} onChange={() => setKinds((s) => ({ ...s, [m]: k }))} className="sr-only" />
                      {k === "percent" ? "%" : t("Rp/bln", "Rp/mo")}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
