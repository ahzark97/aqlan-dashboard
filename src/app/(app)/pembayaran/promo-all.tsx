"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { addCampaign, type CampaignState } from "./actions";

const initial: CampaignState = { error: null };

// Owner only: "Promo untuk semua penghuni", e.g. a Ramadan discount for everyone.
export function PromoForAll({ today }: { today: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"percent" | "amount" | "fixed_rate">("percent");
  const [state, action, pending] = useActionState(addCampaign, initial);
  const [shownFor, setShownFor] = useState<CampaignState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  if (!open || saved) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setShownFor(state);
          }}
          className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
        >
          {t("Promo untuk semua penghuni", "Promo for all tenants")}
        </button>
        {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div>
        <h2 className="text-base">{t("Promo untuk semua penghuni", "Promo for all tenants")}</h2>
        <p className="mt-1 text-xs text-stone-600">
          {t(
            "Setiap penghuni aktif mendapat potongan ini mulai tagihan sewa pertama yang jatuh tempo pada atau sesudah tanggal mulai. Kalau ada dua potongan di bulan yang sama, yang terbesar yang dipakai.",
            "Every current tenant gets this discount from their first rent bill due on or after the start date. If two discounts cover the same month, the bigger one applies.",
          )}
        </p>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-stone-700">{t("Nama promo", "Promo name")}</span>
        <input id="c_name" name="name" required maxLength={60} placeholder={t("Contoh: Promo Ramadan", "Example: Ramadan promo")}
          className={inputClass} {...invalidProps(state, "c_name")} />
        {errorFor(state, "c_name") && <span className="text-sm text-red-700">{errorFor(state, "c_name")}</span>}
      </label>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-stone-700">{t("Jenis", "Type")}</legend>
        <div className="flex flex-wrap gap-2">
          {([
            ["percent", t("Persen", "Percent")],
            ["amount", t("Potongan rupiah", "Rupiah off")],
            ["fixed_rate", t("Harga promo", "Promo price")],
          ] as const).map(([v, l]) => (
            <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 ring-1 ring-stone-200 has-checked:ring-2 has-checked:ring-emerald-600">
              <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="h-5 w-5 accent-emerald-700" />
              <span className="text-sm font-medium">{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "percent" ? (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-stone-700">{t("Potongan (%)", "Discount (%)")}</span>
          <input id="c_percent" name="percent" type="number" inputMode="numeric" min={1} max={90} required defaultValue={10}
            className={inputClass + " max-w-32"} {...invalidProps(state, "c_percent")} />
          {errorFor(state, "c_percent") && <span className="text-sm text-red-700">{errorFor(state, "c_percent")}</span>}
        </label>
      ) : (
        <div className="space-y-1">
          <label htmlFor="c_rupiah" className="text-sm font-medium text-stone-700">
            {kind === "amount" ? t("Potongan per bulan", "Off per month") : t("Harga sewa promo per bulan", "Promo rent per month")}
          </label>
          <MoneyInput id="c_rupiah" name="rupiah" invalid={invalidProps(state, "c_rupiah")} />
          {errorFor(state, "c_rupiah") && <span className="text-sm text-red-700">{errorFor(state, "c_rupiah")}</span>}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="c_start" className="text-sm font-medium text-stone-700">{t("Mulai tanggal", "Starts on")}</label>
          <DateInput id="c_start" name="start" defaultValue={today} required />
          {errorFor(state, "c_start") && <span className="text-sm text-red-700">{errorFor(state, "c_start")}</span>}
        </div>
        <label className="block space-y-1">
          <span className="text-sm font-medium text-stone-700">{t("Berlaku berapa bulan", "For how many months")}</span>
          <input id="c_months" name="months" type="number" inputMode="numeric" min={1} max={24} required defaultValue={1}
            className={inputClass} {...invalidProps(state, "c_months")} />
        </label>
      </div>
      {state.error && !state.field && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t("Pasang promo", "Add promo")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100">
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}
