"use client";

import { useOptimistic, useState, useTransition } from "react";
import { DoorOpen } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { letIn, setHold } from "./actions";

export function LetIn({ id, name }: { id: string; name: string }) {
  const t = useT();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-start gap-1">
      <button type="button" disabled={busy} aria-label={t(`Izinkan ${name} masuk`, `Let ${name} in`)} onClick={() => start(async () => setError(await letIn(id)))} className="key key-teal key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
        <DoorOpen className="h-4 w-4" aria-hidden="true" />
        {busy ? t("Membuka…", "Opening…") : t("Izinkan masuk", "Let in")}
      </button>
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
    </span>
  );
}

export function HoldSwitch({ on }: { on: boolean }) {
  const t = useT();
  const [shown, show] = useOptimistic(on);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button type="button" role="switch" aria-checked={shown} onClick={() => start(async () => { show(!on); setError(await setHold(!on)); })} className="flex min-h-11 w-full items-center gap-3 text-left">
        <span aria-hidden="true" className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors " + (shown ? "bg-emerald-600" : "bg-stone-300")}><span className={"absolute top-0.5 h-5 w-5 rounded-full bg-snow shadow transition-all " + (shown ? "left-[1.375rem]" : "left-0.5")} /></span>
        <span>
          <span className="block text-sm font-semibold text-stone-900">{t("Pendaftar baru menunggu izin", "New sign-ups wait for a yes")}</span>
          <span className="block text-sm text-stone-600">{shown ? t("Mereka bisa setup dan undang staf dulu, lalu menunggu di sini.", "They can set up and invite staff first, then wait here.") : t("Mati: pendaftar baru langsung masuk. Yang sudah menunggu tetap di antrean.", "Off: new sign-ups go straight in. Whoever is waiting stays in the queue.")}</span>
        </span>
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </>
  );
}
