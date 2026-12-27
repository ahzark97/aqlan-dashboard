"use client";

import { useActionState, useState } from "react";
import { Droplets, Plus, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SaveButton } from "@/components/save-button";
import { MoneyInput, inputClass } from "@/components/form-fields";
import { saveMonthlyFees, type FeesState } from "./monthly-fees-actions";
import { keepOnError } from "@/lib/submit";

export type FeeRow = { id: string; name: string; amount: number; allRooms: boolean; active: boolean; rooms: string[] };
type Row = FeeRow & { key: number };
// Keys for rows added by hand. The saved rows use their place in the list: a
// counter would go on counting on the server and differ from the browser.
let key = 1000;

// Owner only: fixed monthly fees tenants pay on top of rent (water, parking,
// wifi). Each becomes its own bill next to every new rent bill.
export function MonthlyFeesForm({ fees, rooms }: { fees: FeeRow[]; rooms: { id: string; code: string }[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveMonthlyFees, { ok: null, error: null } as FeesState);
  const [rows, setRows] = useState<Row[]>(() => fees.map((f, i) => ({ ...f, key: i })));
  const set = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  // New fees get their id after the first save, so the next save changes them
  // instead of making them again.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ids) setRows((rs) => rs.map((r) => ({ ...r, id: state.ids![r.key] ?? r.id })));
  }
  const chip = (on: boolean) =>
    "key key-small inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-semibold " +
    (on ? "key-teal key-down" : "key-plain");

  return (
    <section id="s-monthly-fees" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-water text-cat-water-ink">
          <Droplets className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg">{t("Biaya bulanan penghuni", "Monthly fees for tenants")}</h2>
          <p className="text-xs text-stone-600">
            {t("Mis. air, wifi, sampah. Ditambahkan ke tagihan sewa tiap bulan, tertulis di pesan WhatsApp. Parkir: atur di Parkir dan kendaraan di bawah. Air atau listrik per meteran: catat di Layanan.", "E.g. water, wifi, rubbish. Parking: set it under Parking and vehicles below. Added to each month's rent bill and named in the WhatsApp message. Metered water or power: record it under Services.")}
          </p>
        </div>
      </div>
      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        {rows.map((r) => (
          <fieldset key={r.key} className={"space-y-2.5 rounded-xl p-3 ring-1 ring-stone-200 " + (r.active ? "" : "bg-stone-50")}>
            <input type="hidden" name="key" value={r.key} />
            <input type="hidden" name={`id_${r.key}`} value={r.id} />
            <input type="hidden" name={`scope_${r.key}`} value={r.allRooms ? "all" : "rooms"} />
            {r.allRooms ? null : r.rooms.map((id) => <input key={id} type="hidden" name={`room_${r.key}`} value={id} />)}
            <div className="flex items-start gap-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <input name={`name_${r.key}`} value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} required maxLength={40}
                  aria-label={t("Nama biaya", "Fee name")} placeholder={t("mis. Air", "e.g. Water")} className={inputClass} />
                <div onInput={(e) => set(r.key, { amount: Number((e.target as HTMLInputElement).value.replace(/\D/g, "")) })}><MoneyInput id={`fee-amount-${r.key}`} name={`amount_${r.key}`} defaultValue={r.amount || null} placeholder={t("contoh 50.000", "e.g. 50,000")} /></div>
              </div>
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={t(`Hapus ${r.name}`, `Remove ${r.name}`)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-red-700">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={r.allRooms} onClick={() => set(r.key, { allRooms: true })} className={chip(r.allRooms)}>
                {t("Semua kamar", "All rooms")}
              </button>
              <button type="button" aria-pressed={!r.allRooms} onClick={() => set(r.key, { allRooms: false })} className={chip(!r.allRooms)}>
                {t("Pilih kamar", "Choose rooms")}
              </button>
              {/* Billed or paused: a paused fee stays saved but isn't added to new rent bills. */}
              {r.active && <input type="hidden" name={`active_${r.key}`} value="on" />}
              <button type="button" role="switch" aria-checked={r.active} onClick={() => set(r.key, { active: !r.active })}
                className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                <span className={"relative h-6 w-11 rounded-full transition-colors " + (r.active ? "bg-emerald-600" : "bg-stone-300")}>
                  <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] " + (r.active ? "left-[1.375rem]" : "left-0.5")} />
                </span>
                {r.active ? t("Ditagih", "Billed") : t("Dijeda", "Paused")}
              </button>
            </div>
            {!r.allRooms && (
              <div role="group" aria-label={t("Kamar", "Rooms")} className="flex flex-wrap gap-1.5">
                {rooms.map((room) => {
                  const on = r.rooms.includes(room.id);
                  return (
                    <button key={room.id} type="button" aria-pressed={on}
                      onClick={() => set(r.key, { rooms: on ? r.rooms.filter((x) => x !== room.id) : [...r.rooms, room.id] })}
                      className={chip(on) + " min-w-11 tabular-nums"}>
                      {room.code}
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>
        ))}
        {rows.length < 8 && (
          <button type="button" onClick={() => setRows((rs) => [...rs, { key: key++, id: "", name: "", amount: 0, allRooms: true, active: true, rooms: [] }])}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-semibold text-stone-700 hover:border-brand hover:text-brand">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("Tambah biaya bulanan", "Add a monthly fee")}
          </button>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
