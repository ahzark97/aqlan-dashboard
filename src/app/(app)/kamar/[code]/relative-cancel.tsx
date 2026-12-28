"use client";

import { useState, useTransition } from "react";
import { useT } from "@/components/lang-provider";
import { cancelRelativeStay } from "./tenancy-actions";

// "Batalkan" beside a relative's stay: asks once, then frees the room.
export function ConfirmCancel({ stayId, room }: { stayId: string; room: string }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const button = "min-h-11 px-2 text-sm font-semibold underline-offset-2 hover:underline ";
  return (
    <span className="flex basis-full flex-wrap items-center gap-x-2">
      {asking ? (
        <>
          <span className="text-stone-700">{t(`Batalkan? Kamar ${room} kosong lagi dan tagihannya batal.`, `Cancel? Room ${room} is free again and the bill is void.`)}</span>
          <button type="button" disabled={pending} onClick={() => start(async () => setError((await cancelRelativeStay(stayId)).error))} className={button + "text-red-700"}>
            {pending ? t("Membatalkan…", "Cancelling…") : t("Ya, batalkan", "Yes, cancel")}
          </button>
          <button type="button" disabled={pending} onClick={() => setAsking(false)} className={button + "text-stone-600"}>{t("Tidak", "No")}</button>
        </>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={button + "-ml-2 text-stone-600"}>{t("Batalkan", "Cancel")}</button>
      )}
      {error && <span role="alert" className="basis-full text-red-700">{error}</span>}
    </span>
  );
}
