"use client";

import { useActionState, useState } from "react";
import { useLang, useT } from "@/components/lang-provider";
import { rupiah } from "@/lib/format";
import { PLANS } from "@/lib/site";
import { subscribe, type PayState } from "./actions";

// Month or year, then one button per paid plan. Plans marked "soon" in
// site.ts show without a button.
export function PlanPicker({ current, canPay }: { current: string | null; canPay: boolean }) {
  const t = useT();
  const lang = useLang();
  const [yearly, setYearly] = useState(false);
  const [state, action, pending] = useActionState<PayState, FormData>(subscribe, { error: null });
  const months = yearly ? 12 : 1;

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("Lama langganan", "Billing period")} className="inline-flex rounded-xl bg-stone-100 p-1 ring-1 ring-stone-200">
        {[false, true].map((y) => (
          <button
            key={String(y)}
            type="button"
            aria-pressed={yearly === y}
            onClick={() => setYearly(y)}
            className={"min-h-11 rounded-lg px-5 text-sm font-semibold " + (yearly === y ? "bg-white text-emerald-800 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:text-stone-900")}
          >
            {y ? t("Per tahun", "Yearly") : t("Per bulan", "Monthly")}
          </button>
        ))}
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <ul className="grid gap-4 md:grid-cols-3">
        {PLANS.filter((p) => p.price).map((p) => {
          const amount = yearly ? p.yearly : p.price;
          const mine = p.id === current;
          return (
            <li key={p.id} className={"flex flex-col rounded-2xl bg-white p-5 " + (mine ? "ring-2 ring-emerald-700" : "ring-1 ring-stone-200")}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-stone-900">{p.name}</h3>
                {mine && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">{t("Paket Anda", "Your plan")}</span>}
              </div>
              <p className="mt-1 text-sm text-stone-600">{lang === "en" ? p.limitsEn : p.limitsId}</p>
              <p className="mt-4 font-display text-2xl font-medium tabular-nums text-stone-900">
                {rupiah(amount)}
                <span className="text-sm text-stone-600"> /{yearly ? t("tahun", "year") : t("bulan", "month")}</span>
              </p>
              <div className="flex-1" />
              {p.soon ? (
                <p className="mt-5 flex min-h-11 items-center text-sm font-medium text-stone-600">{t("Segera hadir", "Coming soon")}</p>
              ) : canPay ? (
                <form action={action} className="mt-5">
                  <input type="hidden" name="plan" value={p.id} />
                  <input type="hidden" name="months" value={months} />
                  <button
                    type="submit"
                    disabled={pending}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60"
                  >
                    {pending ? t("Membuka…", "Opening…") : mine ? t("Perpanjang", "Renew") : t(`Pilih ${p.name}`, `Choose ${p.name}`)}
                  </button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
