"use client";

import { useActionState, useState, useTransition } from "react";
import { useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { addDiscount, removeDiscount, type DiscountState } from "./discount-actions";

export type DiscountItem = { id: string; name: string; summary: string; months: string };
export type PeriodOption = { n: number; label: string };

const initial: DiscountState = { error: null };

// Owner only: rent discounts on this tenant (e.g. a Ramadan promo), plus a form to add one.
export function RentDiscounts({
  code,
  tenancyId,
  items,
  periods,
}: {
  code: string;
  tenancyId: string;
  items: DiscountItem[];
  periods: PeriodOption[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"percent" | "amount" | "fixed_rate">("percent");
  const [state, action, pending] = useActionState(addDiscount.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<DiscountState | null>(null);
  const [removing, startRemove] = useTransition();
  const [removeMsg, setRemoveMsg] = useState<DiscountState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  return (
    <section className="mt-6 space-y-3 border-t border-stone-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-stone-900">{t("Potongan sewa", "Rent discounts")}</h3>
        {(!open || saved) && (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setShownFor(state);
            }}
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-emerald-800 underline underline-offset-2 hover:bg-stone-50"
          >
            {t("Tambah potongan", "Add discount")}
          </button>
        )}
      </div>

      {items.length === 0 && (!open || saved) && (
        <p className="text-sm text-stone-600">
          {t("Belum ada. Contoh: diskon bulan Ramadan, atau potongan untuk penghuni lama.", "None yet. For example a Ramadan discount, or a loyalty discount.")}
        </p>
      )}

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-900">{d.name}</p>
                <p className="text-xs text-emerald-800">{d.summary} · {d.months}</p>
              </div>
              <button
                type="button"
                disabled={removing}
                onClick={() => {
                  if (!confirm(t(`Hapus potongan "${d.name}"? Tagihan yang belum dibayar kembali ke harga normal.`, `Remove "${d.name}"? Unpaid bills go back to the normal price.`))) return;
                  startRemove(async () => setRemoveMsg(await removeDiscount(code, d.id)));
                }}
                className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                {t("Hapus", "Remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {removeMsg?.error && <p role="alert" className="text-sm text-red-700">{removeMsg.error}</p>}
      {removeMsg?.ok && <p role="status" className="text-sm text-emerald-800">{removeMsg.ok}</p>}
      {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}

      {open && !saved && (
        <form onSubmit={keepOnError(action)} className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <label className="block space-y-1">
            <span className="text-sm font-medium text-stone-700">{t("Nama potongan", "Discount name")}</span>
            <input id="name" name="name" required maxLength={60} placeholder={t("Contoh: Promo Ramadan", "Example: Ramadan promo")}
              className={inputClass} {...invalidProps(state, "name")} />
            {errorFor(state, "name") && <span className="text-sm text-red-700">{errorFor(state, "name")}</span>}
          </label>

          <fieldset>
            <legend className="mb-1 text-sm font-medium text-stone-700">{t("Jenis", "Type")}</legend>
            <div className="flex flex-wrap gap-2">
              {([
                ["percent", t("Persen", "Percent")],
                ["amount", t("Potongan rupiah", "Rupiah off")],
                ["fixed_rate", t("Harga promo", "Promo price")],
              ] as const).map(([v, l]) => (
                <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-stone-200 has-checked:ring-2 has-checked:ring-emerald-600">
                  <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="h-5 w-5 accent-emerald-700" />
                  <span className="text-sm font-medium">{l}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {kind === "percent" ? (
            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">{t("Potongan (%)", "Discount (%)")}</span>
              <input id="percent" name="percent" type="number" inputMode="numeric" min={1} max={90} required defaultValue={10}
                className={inputClass + " max-w-32"} {...invalidProps(state, "percent")} />
              {errorFor(state, "percent") && <span className="text-sm text-red-700">{errorFor(state, "percent")}</span>}
            </label>
          ) : (
            <div className="space-y-1">
              <label htmlFor="rupiah" className="text-sm font-medium text-stone-700">
                {kind === "amount" ? t("Potongan per bulan", "Off per month") : t("Harga sewa promo per bulan", "Promo rent per month")}
              </label>
              <MoneyInput id="rupiah" name="rupiah" invalid={invalidProps(state, "rupiah")} />
              {errorFor(state, "rupiah") && <span className="text-sm text-red-700">{errorFor(state, "rupiah")}</span>}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">{t("Mulai dari tagihan", "Starting with the bill")}</span>
              <select id="from" name="from" required className={inputClass} {...invalidProps(state, "from")}>
                {periods.map((p) => (
                  <option key={p.n} value={p.n}>{p.label}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">{t("Berlaku berapa bulan", "For how many months")}</span>
              <input id="months" name="months" type="number" inputMode="numeric" min={1} max={24} required defaultValue={1}
                className={inputClass} {...invalidProps(state, "months")} />
            </label>
          </div>

          <p className="text-xs text-stone-500">
            {t(
              "Kalau ada dua potongan di bulan yang sama, yang terbesar yang dipakai. Tagihan yang sudah dibayar tidak berubah.",
              "If two discounts cover the same month, the bigger one applies. Paid bills don't change.",
            )}
          </p>
          {state.error && !state.field && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan potongan", "Save discount")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
