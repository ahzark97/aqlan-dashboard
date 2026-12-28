"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { Field, inputClass } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { saveSecrets, type MessageState } from "./actions";

export type SecretValues = { wifiName: string; wifiPassword: string; gateCode: string };

// WiFi and the gate code: one record, filled in here or in Fasilitas.
export function SecretsForm({ wifiName, wifiPassword, gateCode }: SecretValues) {
  const t = useT();
  const [state, action, pending] = useActionState(saveSecrets, { error: null } as MessageState);
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={t("Nama WiFi", "WiFi name")} htmlFor="wifi_name"><input id="wifi_name" name="wifi_name" defaultValue={wifiName} maxLength={60} autoComplete="off" className={inputClass} /></Field>
        <Field label={t("Kata sandi WiFi", "WiFi password")} htmlFor="wifi_password"><input id="wifi_password" name="wifi_password" defaultValue={wifiPassword} maxLength={80} autoComplete="off" className={inputClass} /></Field>
        <Field label={t("Kode gerbang", "Gate code")} htmlFor="gate_code"><input id="gate_code" name="gate_code" defaultValue={gateCode} maxLength={60} autoComplete="off" className={inputClass} /></Field>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="submit" disabled={pending} className="key key-teal key-small inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold">{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        <p className="min-w-0 flex-1 basis-52 text-xs text-stone-600">{t("Sama di Fasilitas dan Pesan & email. Hanya pemilik yang melihatnya, dan hanya dipakai di pesan untuk penghuni.", "The same in Facilities and Messages & email. Only owners see it, and only messages to tenants use it.")}</p>
      </div>
    </form>
  );
}
