"use client";

import { Select } from "@/components/select";
import { useActionState, useState, useTransition } from "react";
import { Plus, Tag, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { keepOnError } from "@/lib/submit";
import { MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { perTerm, termText } from "@/lib/rent-term";
import { addDiscount, removeDiscount, type DiscountState } from "./discount-actions";

export type DiscountItem = { id: string; name: string; summary: string; months: string };
export type PeriodOption = { n: number; label: string };
type Kind = "percent" | "amount" | "fixed_rate";
type Draft = { name: string; kind: Kind; value: number | null; months: number };

const initial: DiscountState = { error: null };

// One-tap starting points; everything stays editable.
const PRESETS: { label: [string, string]; draft: Draft }[] = [
  { label: ["Ramadan 10%", "Ramadan 10%"], draft: { name: "Promo Ramadan", kind: "percent", value: 10, months: 1 } },
  { label: ["Penghuni setia −100rb", "Loyal tenant −100k"], draft: { name: "Penghuni setia", kind: "amount", value: 100000, months: 3 } },
  { label: ["Akhir tahun 5%", "Year-end 5%"], draft: { name: "Promo akhir tahun", kind: "percent", value: 5, months: 1 } },
];

const EMPTY: Draft = { name: "", kind: "percent", value: 10, months: 1 };

// Owner only: rent discounts on this tenant, shown as promo tickets.
export function RentDiscounts({ code, tenancyId, items, periods, term }: { code: string; tenancyId: string; items: DiscountItem[]; periods: PeriodOption[]; term: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState(addDiscount.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<DiscountState | null>(null);
  const [removing, startRemove] = useTransition();
  const [removeMsg, setRemoveMsg] = useState<DiscountState | null>(null);
  const [ask, popup] = useAsk();
  const saved = Boolean(state.ok) && state !== shownFor;
  const showForm = open && !saved;

  // One bill can be a year in a kontrakan: `term` is its months, and the
  // choices below count bills.
  const counts = Array.from({ length: Math.min(12, Math.max(1, Math.floor(60 / term))) }, (_, i) => i + 1);
  function start(d: Draft) {
    setDraft(term === 1 ? d : { ...d, months: 1 });
    setFormKey((k) => k + 1);
    setOpen(true);
    setShownFor(state);
  }

  const kinds: [Kind, string][] = [
    ["percent", "%"],
    ["amount", t("−Rp", "−Rp")],
    ["fixed_rate", t("Harga promo", "Promo price")],
  ];

  return (
    <section className="mt-6 space-y-3 border-t border-stone-200 pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base text-stone-900">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gold-50 text-gold-700 ring-1 ring-gold-200">
            <Tag className="h-4 w-4" aria-hidden="true" />
          </span>
          {t("Potongan sewa", "Rent discounts")}
        </h3>
        {!showForm && (
          <button type="button" onClick={() => start(EMPTY)}
            className="key key-plain key-small inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold px-3">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("Potongan", "Discount")}
          </button>
        )}
      </div>

      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {items.map((d) => (
            <li key={d.id} className="flex items-center gap-1 rounded-xl border border-dashed border-gold-500 bg-gold-50 py-1 pl-3 pr-1">
              <div className="min-w-0 leading-tight">
                <p className="text-sm font-bold text-gold-700">{d.name} · {d.summary}</p>
                <p className="text-xs text-stone-600">{d.months}</p>
              </div>
              <button
                type="button"
                disabled={removing}
                aria-label={t(`Hapus ${d.name}`, `Remove ${d.name}`)}
                onClick={() => {
                  ask({ title: t(`Hapus "${d.name}"?`, `Remove "${d.name}"?`), body: t("Tagihan yang belum dibayar kembali ke harga normal.", "Unpaid bills go back to the normal price."), yes: t("Ya, hapus", "Yes, remove"), run: () => startRemove(async () => setRemoveMsg(await removeDiscount(code, d.id))) });
                }}
                className="key key-plain key-danger key-small inline-flex h-11 w-11 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {popup}

      {!showForm && items.length === 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-stone-600">{t("Coba:", "Try:")}</span>
          {PRESETS.map((p) => (
            <button key={p.label[0]} type="button" onClick={() => start(p.draft)}
              className="min-h-11 rounded-full bg-stone-50 px-3 text-sm font-medium text-stone-700 ring-1 ring-stone-200 hover:ring-gold-500">
              {t(p.label[0], p.label[1])}
            </button>
          ))}
        </div>
      )}

      {removeMsg?.error && <p role="alert" className="text-sm text-red-700">{removeMsg.error}</p>}
      {removeMsg?.ok && <p role="status" className="text-sm text-emerald-800">{removeMsg.ok}</p>}
      {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}

      {showForm && (
        <form key={formKey} onSubmit={keepOnError(action)} className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.label[0]} type="button" onClick={() => start(p.draft)}
                className="min-h-9 rounded-full bg-white px-3 text-xs font-medium text-stone-700 ring-1 ring-stone-200 hover:ring-gold-500">
                {t(p.label[0], p.label[1])}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input id="name" name="name" required maxLength={60} defaultValue={draft.name} aria-label={t("Nama potongan", "Discount name")}
              placeholder={t("Nama, mis. Promo Ramadan", "Name, e.g. Ramadan promo")} className={inputClass} {...invalidProps(state, "name")} />
            <div role="radiogroup" aria-label={t("Jenis", "Type")} className="inline-flex gap-1 rounded-xl bg-seg p-1">
              {kinds.map(([v, l]) => (
                <label key={v} className="inline-flex min-h-9 cursor-pointer items-center rounded-lg px-3 text-sm font-semibold text-stone-600 hover:text-stone-900 has-checked:bg-key has-checked:text-emerald-800 has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-emerald-600">
                  <input type="radio" name="kind" value={v} checked={draft.kind === v} onChange={() => setDraft((d) => ({ ...d, kind: v }))} className="sr-only" />
                  {l}
                </label>
              ))}
            </div>
          </div>
          {errorFor(state, "name") && <p className="text-sm text-red-700">{errorFor(state, "name")}</p>}

          <div className="grid gap-2 sm:grid-cols-3">
            {draft.kind === "percent" ? (
              <div className="relative">
                <input id="percent" name="percent" type="number" inputMode="numeric" min={1} max={90} required defaultValue={draft.value ?? 10}
                  aria-label={t("Potongan persen", "Percent off")} className={inputClass + " pr-9"} {...invalidProps(state, "percent")} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-stone-500">%</span>
              </div>
            ) : (
              <MoneyInput id="rupiah" name="rupiah" defaultValue={draft.kind === "amount" ? draft.value : null}
                placeholder={draft.kind === "amount" ? (term === 1 ? t("potongan / bulan", "off / month") : t(`potongan ${perTerm(term, t)}`, `off ${perTerm(term, t)}`)) : term === 1 ? t("sewa promo / bulan", "promo rent / month") : t(`sewa promo ${perTerm(term, t)}`, `promo rent ${perTerm(term, t)}`)}
                invalid={invalidProps(state, "rupiah")} />
            )}
            <Select id="from" name="from" required aria-label={t("Mulai dari tagihan", "Starting bill")} className={inputClass} {...invalidProps(state, "from")}>
              {periods.map((p) => <option key={p.n} value={p.n}>{p.label}</option>)}
            </Select>
            <Select id="months" name="months" defaultValue={draft.months} aria-label={t("Berapa lama", "For how long")} className={inputClass}>
              {counts.map((n) => (
                <option key={n} value={n}>{term === 1 ? t(`${n} bulan`, `${n} month${n === 1 ? "" : "s"}`) : termText(n * term, t)}</option>
              ))}
            </Select>
          </div>
          {(errorFor(state, "percent") || errorFor(state, "rupiah")) && (
            <p className="text-sm text-red-700">{errorFor(state, "percent") ?? errorFor(state, "rupiah")}</p>
          )}
          {state.error && !state.field && <p role="alert" className="text-sm text-red-700">{state.error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
              {pending ? t("Menyimpan…", "Saving…") : t("Pasang", "Apply")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-3 text-sm font-semibold">
              {t("Batal", "Cancel")}
            </button>
            <span className="text-xs text-stone-500">{t("Dua potongan di satu tagihan? Yang terbesar dipakai.", "Two on one bill? The bigger one wins.")}</span>
          </div>
        </form>
      )}
    </section>
  );
}
