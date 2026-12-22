"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { savePrepayRules, type PrepayRulesState } from "./actions";

export type PrepayRule = { months: number; kind: "percent" | "amount"; value: number };

// Owner only: "bayar N bulan sekaligus" discounts, shown in Pengaturan.
export function PrepayRulesForm({ rules }: { rules: PrepayRule[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePrepayRules, { ok: null, error: null } as PrepayRulesState);
  const initialKinds = Object.fromEntries([3, 6, 12].map((m) => [m, rules.find((r) => r.months === m)?.kind ?? "percent"]));
  const [kinds, setKinds] = useState<Record<number, string>>(initialKinds);

  return (
    <section id="bayar-di-muka" className="scroll-mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <div>
        <h2 className="text-base">{t("Potongan bayar di muka", "Prepay discounts")}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
          {t(
            "Potongan kalau penghuni membayar beberapa bulan sekaligus. Kosongkan kalau tidak ada. Uang bayar di muka tidak dikembalikan kalau penghuni keluar lebih cepat.",
            "Discounts when a tenant pays several months at once. Leave empty for none. Prepaid money is not refunded if the tenant leaves early.",
          )}
        </p>
      </div>
      <form action={action} className="space-y-3">
        {[3, 6, 12].map((m) => {
          const rule = rules.find((r) => r.months === m);
          return (
            <div key={m} className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-stone-200">
              <span className="w-24 text-sm font-medium text-stone-800">{t(`${m} bulan`, `${m} months`)}</span>
              <select
                name={`kind_${m}`}
                value={kinds[m]}
                onChange={(e) => setKinds((k) => ({ ...k, [m]: e.target.value }))}
                aria-label={t(`Jenis potongan ${m} bulan`, `${m}-month discount type`)}
                className={inputClass + " w-auto"}
              >
                <option value="percent">{t("Persen", "Percent")}</option>
                <option value="amount">{t("Rupiah per bulan", "Rupiah per month")}</option>
              </select>
              <input
                name={`value_${m}`}
                inputMode="numeric"
                defaultValue={rule ? String(rule.value) : ""}
                placeholder={kinds[m] === "percent" ? t("mis. 5", "e.g. 5") : t("mis. 100000", "e.g. 100000")}
                aria-label={t(`Potongan ${m} bulan`, `${m}-month discount`)}
                className={inputClass + " w-36"}
              />
              <span className="text-sm text-stone-600">{kinds[m] === "percent" ? "%" : t("Rp / bulan", "Rp / month")}</span>
            </div>
          );
        })}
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
