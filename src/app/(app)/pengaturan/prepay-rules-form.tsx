"use client";

import { Select } from "@/components/select";
import { dotted } from "@/lib/money-client";
import { useActionState, useState } from "react";
import { CalendarCheck, Plus, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { savePrepayRules, type PrepayRulesState } from "./actions";
import { keepOnError } from "@/lib/submit";
import { termText } from "@/lib/rent-term";

export type PrepayRule = { months: number; kind: "percent" | "amount"; value: number };

// Owner only: "bayar N bulan sekaligus" discounts. One row per month count
// (2–12); add or remove rows. An empty value means no discount.
const START = [3, 6, 12];
// A kontrakan is often paid by the year, up to five ahead.
const HOUSE_START = [12, 24, 36];
const HOUSE_MONTHS = [24, 36, 48, 60, 12, 6, 3, 2, 4, 5, 7, 8, 9, 10, 11, 18];
let key = 0;

export function PrepayRulesForm({ rules, house = false }: { rules: PrepayRule[]; house?: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(savePrepayRules, { ok: null, error: null } as PrepayRulesState);
  const [rows, setRows] = useState(() =>
    (rules.length ? [...rules].sort((a, b) => a.months - b.months) : (house ? HOUSE_START : START).map((m) => ({ months: m, kind: "percent" as const, value: 0 }))).map((r) => ({
      id: ++key,
      months: r.months,
      kind: r.kind as string,
      value: r.value ? String(r.value) : "",
    })),
  );
  const used = new Set(rows.map((r) => r.months));
  const long = (m: number) => (house ? termText(m, t) : t(`${m} bulan`, `${m} months`));
  const free = (house ? HOUSE_MONTHS : Array.from({ length: 11 }, (_, i) => i + 2)).filter((m) => !used.has(m));
  const set = (id: number, patch: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <section id="bayar-di-muka" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-pay text-cat-pay-ink">
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg">{t("Potongan bayar di muka", "Prepay discounts")}</h2>
          <p className="text-xs text-stone-600">{house
            ? t("Untuk penyewa yang membayar beberapa masa sewa sekaligus. Kosongkan kalau tidak ada. Uang di muka tidak dikembalikan.", "For tenants who pay several rent periods at once. Leave empty for none. Prepaid money isn't refunded.")
            : t("Untuk 2 sampai 12 bulan. Kosongkan kalau tidak ada. Uang di muka tidak dikembalikan.", "For 2 to 12 months. Leave empty for none. Prepaid money isn't refunded.")}</p>
        </div>
      </div>
      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id} className="space-y-2 rounded-xl bg-stone-50 p-2.5 ring-1 ring-stone-200">
              <div className="flex items-center gap-2">
                <Select
                  name="months"
                  value={r.months}
                  onChange={(e) => set(r.id, { months: Number(e.target.value) })}
                  aria-label={t("Lama bayar di muka", "How long is paid ahead")}
                  wrap="flex-1"
                  className="min-h-11 w-full rounded-lg bg-white px-3 font-display text-base font-bold text-stone-900 ring-1 ring-stone-200"
                >
                  {[r.months, ...free].sort((a, b) => a - b).map((m) => (
                    <option key={m} value={m}>{long(m)}</option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                  aria-label={t(`Hapus ${long(r.months)}`, `Remove ${long(r.months)}`)}
                  className="key key-plain key-danger key-small inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex items-center rounded-lg bg-white ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-emerald-600">
                <span className="pl-2 text-sm text-stone-500">−</span>
                <input
                  name="value"
                  inputMode="numeric"
                  value={r.value}
                  onChange={(e) => {
                    if (r.kind === "amount") dotted(e.target);
                    set(r.id, { value: e.target.value });
                  }}
                  placeholder={t("tidak ada", "none")}
                  aria-label={t(`Potongan ${long(r.months)}`, `Discount for ${long(r.months)}`)}
                  className="min-h-10 w-full min-w-0 bg-transparent px-1 text-sm font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-stone-400"
                />
              </div>
              <input type="hidden" name="kind" value={r.kind} />
              <div role="radiogroup" aria-label={t("Satuan", "Unit")} className="flex gap-1 rounded-xl bg-seg p-1">
                {(["percent", "amount"] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={r.kind === k} onClick={() => set(r.id, { kind: k })}
                    className={"flex min-h-9 flex-1 items-center justify-center rounded-lg text-xs font-semibold " + (r.kind === k ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}>
                    {k === "percent" ? "%" : t("Rp/bln", "Rp/mo")}
                  </button>
                ))}
              </div>
            </li>
          ))}
          {free.length > 0 && (
            // Beside the others when there is room, otherwise a slim row below.
            <li className={(rows.length % 2 ? "" : "sm:col-span-2 ") + (rows.length % 3 ? "lg:col-span-1" : "lg:col-span-3")}>
              <button
                type="button"
                onClick={() => setRows((rs) => [...rs, { id: ++key, months: free[0], kind: "percent", value: "" }])}
                className="flex h-full min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 text-sm font-semibold text-stone-600 hover:border-emerald-600 hover:text-emerald-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {house ? t("Tambah pilihan lama", "Add another length") : t("Tambah jumlah bulan", "Add a month count")}
              </button>
            </li>
          )}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
