"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useHouse, useT } from "@/components/lang-provider";
import { Field, inputClass } from "@/components/form-fields";
import { Select } from "@/components/select";
import { blockLetter } from "@/lib/room-code";
import { keepOnError } from "@/lib/submit";
import type { Wifi } from "@/lib/wa-library";
import { saveSecrets, type MessageState } from "./actions";

// more: null until 0081 is in the database, then one WiFi is all there is.
export type SecretValues = { wifiName: string; wifiPassword: string; gateCode: string; group: string | null; more: Wifi[] | null; floors: number[] };

// WiFi and the gate code: one record, filled in here or in Fasilitas.
export function SecretsForm({ wifiName, wifiPassword, gateCode, group, more, floors }: SecretValues) {
  const t = useT();
  const house = useHouse();
  const [state, action, pending] = useActionState(saveSecrets, { error: null } as MessageState);
  const [rows, setRows] = useState(() => (more ?? []).map((w, i) => ({ ...w, id: i })));
  const set = (id: number, change: Partial<Wifi>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...change } : x)));
  const free = floors.filter((f) => !rows.some((r) => r.floor === f));
  const floorName = (f: number) => (house ? t(`Blok ${blockLetter(f)}`, `Block ${blockLetter(f)}`) : t(`Lantai ${f}`, `Floor ${f}`));
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={rows.length ? t("WiFi umum", "General WiFi") : t("Nama WiFi", "WiFi name")} htmlFor="wifi_name"><input id="wifi_name" name="wifi_name" defaultValue={wifiName} maxLength={60} autoComplete="off" className={inputClass} /></Field>
        <Field label={t("Kata sandi WiFi", "WiFi password")} htmlFor="wifi_password"><input id="wifi_password" name="wifi_password" defaultValue={wifiPassword} maxLength={80} autoComplete="off" className={inputClass} /></Field>
        <Field label={t("Kode gerbang", "Gate code")} htmlFor="gate_code"><input id="gate_code" name="gate_code" defaultValue={gateCode} maxLength={60} autoComplete="off" className={inputClass} /></Field>
        {group !== null && <div className="max-sm:col-span-2 sm:col-span-3"><Field label={t("Tautan grup WhatsApp (opsional)", "WhatsApp group link (optional)")} htmlFor="group_link"><input id="group_link" name="group_link" type="url" inputMode="url" defaultValue={group} maxLength={90} autoComplete="off" placeholder="https://chat.whatsapp.com/…" className={inputClass} /></Field></div>}
      </div>
      {more && (
        <>
          <input type="hidden" name="wifi_more" value={JSON.stringify(rows.map(({ floor, name, password }) => ({ floor, name, password })))} />
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-[1fr_auto] items-end gap-2 border-t border-stone-200 pt-3 sm:grid-cols-[9rem_1fr_1fr_auto]">
              <Select aria-label={t("Untuk lantai", "For which floor")} value={r.floor} onChange={(e) => set(r.id, { floor: Number(e.target.value) })} className={inputClass}>
                {[...new Set([r.floor, ...free])].sort((a, b) => a - b).map((f) => <option key={f} value={f}>{floorName(f)}</option>)}
              </Select>
              <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} aria-label={t(`Hapus WiFi ${floorName(r.floor)}`, `Remove the WiFi of ${floorName(r.floor)}`)} className="key key-plain key-danger key-small grid h-11 w-11 place-items-center rounded-lg sm:order-last"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
              <div className="col-span-2 grid grid-cols-2 gap-2">
                <input value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} aria-label={t("Nama WiFi", "WiFi name")} placeholder={t("Nama WiFi", "WiFi name")} maxLength={60} autoComplete="off" className={inputClass} />
                <input value={r.password} onChange={(e) => set(r.id, { password: e.target.value })} aria-label={t("Kata sandi WiFi", "WiFi password")} placeholder={t("Kata sandi", "Password")} maxLength={80} autoComplete="off" className={inputClass} />
              </div>
            </div>
          ))}
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="submit" disabled={pending} className="key key-teal key-small inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold">{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        {more && free.length > 0 && rows.length < 10 && (
          <button type="button" onClick={() => setRows([...rows, { id: Math.max(-1, ...rows.map((r) => r.id)) + 1, floor: free[0], name: "", password: "" }])} className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold">
            <Plus className="h-4 w-4" aria-hidden="true" />{house ? t("WiFi per blok", "WiFi per block") : t("WiFi per lantai", "WiFi per floor")}
          </button>
        )}
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      </div>
      <p className="text-xs text-stone-600">
        {rows.length > 0 && t("Pesannya memakai WiFi di lantai penghuni itu; kalau tidak ada, WiFi umum. ", "The message uses the WiFi of that tenant's floor, or else the general one. ")}
        {t("Sama di Fasilitas dan Pesan & email. Hanya pemilik yang melihatnya, dan hanya dipakai di pesan untuk penghuni.", "The same in Facilities and Messages & email. Only owners see it, and only messages to tenants use it.")}
      </p>
    </form>
  );
}
