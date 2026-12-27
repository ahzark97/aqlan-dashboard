"use client";

import { useT } from "@/components/lang-provider";

// The 6-digit code from the authenticator app.
export function CodeInput({ id = "kode", autoFocus = false }: { id?: string; autoFocus?: boolean }) {
  const t = useT();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-stone-700">{t("Kode 6 angka", "6-digit code")}</label>
      <input id={id} name="kode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus={autoFocus}
        className="block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-center font-display text-2xl tracking-[0.3em] text-stone-900 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
    </div>
  );
}
