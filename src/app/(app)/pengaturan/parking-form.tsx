"use client";

import { useActionState, useState } from "react";
import { Bike, Plus, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SaveButton } from "@/components/save-button";
import { Field, MoneyInput, inputClass } from "@/components/form-fields";
import type { Parking } from "@/lib/vehicles";
import { saveParking, type ParkingState } from "./parking-actions";

type Row = { key: number; id: string; name: string; fee: number; places: number | null };

// Owner only: each kos decides if there is parking, for what, how many and
// for how much. used: how many of each kind current tenants have.
export function ParkingForm({ parking, used }: { parking: Parking; used: Record<string, number> }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveParking, { ok: null, error: null } as ParkingState);
  const [on, setOn] = useState(parking.on);
  const [rows, setRows] = useState<Row[]>(() => parking.types.map((x, i) => ({ ...x, key: i })));
  const [next, setNext] = useState(1000);
  return (
    <section id="s-parking" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-net text-cat-net-ink">
          <Bike className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg">{t("Parkir dan kendaraan", "Parking and vehicles")}</h2>
          <p className="text-xs text-stone-600">
            {t("Biayanya masuk tagihan sewa penghuni yang punya kendaraan.", "The fee goes on the rent bill of tenants with a vehicle.")}
          </p>
        </div>
      </div>
      <form action={action} className="space-y-3">
        {on && <input type="hidden" name="on" value="on" />}
        <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} className="-ml-2 inline-flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">
          <span className={"relative h-6 w-11 rounded-full transition-colors " + (on ? "bg-emerald-600" : "bg-stone-300")}>
            <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] " + (on ? "left-[1.375rem]" : "left-0.5")} />
          </span>
          {on ? t("Ada tempat parkir", "There is parking") : t("Tidak ada tempat parkir", "No parking")}
        </button>
        {/* Kept in the form while off, so nothing is lost when it's on again. */}
        <div hidden={!on} className="space-y-3">
          {rows.map((r) => (
            <div key={r.key} className="relative flex items-start gap-2 rounded-xl p-3 ring-1 ring-stone-200">
              <input type="hidden" name="key" value={r.key} />
              <input type="hidden" name={`id_${r.key}`} value={r.id} />
              <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="max-sm:col-span-2 max-sm:pr-12">
                  <Field label={t("Jenis", "Kind")} htmlFor={`v-name-${r.key}`}>
                    <input id={`v-name-${r.key}`} name={`name_${r.key}`} defaultValue={r.name} maxLength={30} placeholder={t("mis. Sepeda", "e.g. Bicycle")} className={inputClass} />
                  </Field>
                </div>
                <Field label={t("Biaya per bulan", "Fee per month")} htmlFor={`v-fee-${r.key}`}>
                  <MoneyInput id={`v-fee-${r.key}`} name={`fee_${r.key}`} defaultValue={r.fee || null} required={false} placeholder={t("gratis", "free")} />
                </Field>
                <Field label={t("Jumlah tempat", "Places")} htmlFor={`v-places-${r.key}`}>
                  <input id={`v-places-${r.key}`} name={`places_${r.key}`} defaultValue={r.places ?? ""} inputMode="numeric" maxLength={3} placeholder={t("tanpa batas", "no limit")} className={inputClass} />
                </Field>
                {(used[r.id] ?? 0) > 0 && (
                  <p className="col-span-full text-xs text-stone-600">
                    {r.places ? t(`${used[r.id]} dari ${r.places} tempat terpakai.`, `${used[r.id]} of ${r.places} places taken.`) : t(`${used[r.id]} tercatat sekarang.`, `${used[r.id]} noted now.`)}
                  </p>
                )}
              </div>
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={t(`Hapus ${r.name}`, `Remove ${r.name}`)}
                className="inline-flex h-11 w-11 shrink-0 max-sm:absolute max-sm:right-2 max-sm:top-9 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          {rows.length < 8 && (
            <button type="button" onClick={() => { setRows((rs) => [...rs, { key: next, id: "", name: "", fee: 0, places: null }]); setNext(next + 1); }}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-semibold text-stone-700 hover:border-brand hover:text-brand">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("Tambah jenis kendaraan", "Add a kind of vehicle")}
            </button>
          )}
          <div className="sm:max-w-xs">
            <Field label={t("Paling banyak per penghuni", "Most per tenant")} htmlFor="per_tenant">
              <input id="per_tenant" name="per_tenant" defaultValue={parking.perTenant ?? ""} inputMode="numeric" maxLength={2} placeholder={t("tanpa batas", "no limit")} className={inputClass} />
            </Field>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
