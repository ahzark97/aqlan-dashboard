"use client";

import { Select } from "@/components/select";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { rupiahText } from "@/lib/money-client";
import type { Parking, Vehicle } from "@/lib/vehicles";

// Optional: the vehicles a tenant keeps here. Hidden behind one button until
// there is one. The kinds, fees and limits come from Pengaturan.
export function VehicleFields({ parking, saved = [] }: { parking: Parking; saved?: Vehicle[] }) {
  const t = useT();
  const [rows, setRows] = useState(() => saved.map((v, i) => ({ ...v, key: i })));
  const [next, setNext] = useState(1000);
  const set = (key: number, patch: Partial<Vehicle>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  // No parking here: only show what was noted before.
  if (!saved.length && (!parking.on || !parking.types.length)) return null;
  const full = parking.perTenant !== null && rows.length >= parking.perTenant;

  return (
    <fieldset id="vehicles" className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-stone-700">{t("Kendaraan (opsional)", "Vehicles (optional)")}</legend>
      <input type="hidden" name="vehicles" value={JSON.stringify(rows.map(({ id, typeId, plate, note }) => ({ id, typeId, plate, note })))} />
      {rows.map((r) => {
        const fee = parking.on ? (parking.types.find((x) => x.id === r.typeId)?.fee ?? 0) : 0;
        return (
          <div key={r.key} className="relative rounded-xl p-3 ring-1 ring-stone-200">
            <div className="flex items-start gap-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-3">
                <label className="block space-y-1 text-xs font-medium text-stone-600 max-sm:pr-12">{t("Jenis", "Kind")}<Select aria-label={t("Jenis kendaraan", "Kind of vehicle")} value={r.typeId ?? ""} onChange={(e) => set(r.key, { typeId: e.target.value || null })} className={inputClass}>
                  {r.typeId === null && <option value="">{r.kind}</option>}
                  {parking.types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </Select></label>
                <label className="block space-y-1 text-xs font-medium text-stone-600">{t("Nomor plat (opsional)", "Plate (optional)")}<input aria-label={t("Nomor plat", "Plate number")} placeholder="B 1234 XYZ" maxLength={15} autoComplete="off"
                  value={r.plate} onChange={(e) => set(r.key, { plate: e.target.value })} className={inputClass + " uppercase"} /></label>
                <label className="block space-y-1 text-xs font-medium text-stone-600">{t("Merek dan warna (opsional)", "Make and colour (optional)")}<input aria-label={t("Merek dan warna", "Make and colour")} placeholder={t("Honda Beat hitam", "Black Honda Beat")} maxLength={60} autoComplete="off"
                  value={r.note} onChange={(e) => set(r.key, { note: e.target.value })} className={inputClass} /></label>
              </div>
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={t(`Hapus kendaraan ${r.plate}`, `Remove vehicle ${r.plate}`)}
                className="key key-plain key-danger key-small inline-flex h-11 w-11 shrink-0 max-sm:absolute! max-sm:right-2 max-sm:top-3 items-center justify-center rounded-lg">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {fee > 0 && (
              <p className="mt-1.5 text-xs text-stone-600">
                {t(`Parkir ${rupiahText(fee)} per bulan, masuk tagihan sewa berikutnya.`, `Parking is ${rupiahText(fee)} a month, added to the next rent bill.`)}
              </p>
            )}
          </div>
        );
      })}
      {full ? (
        <p className="text-xs text-stone-600">{t(`Batas kos ini ${parking.perTenant} kendaraan per penghuni.`, `This kos allows ${parking.perTenant} per tenant.`)}</p>
      ) : (
        parking.on && parking.types.length > 0 && (
          <button type="button"
            onClick={() => { setRows((rs) => [...rs, { key: next, id: null, typeId: parking.types[0].id, kind: parking.types[0].name, plate: "", note: "" }]); setNext(next + 1); }}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-semibold text-stone-700 hover:border-brand hover:text-brand">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("Tambah kendaraan", "Add a vehicle")}
          </button>
        )
      )}
    </fieldset>
  );
}
