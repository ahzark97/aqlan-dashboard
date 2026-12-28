"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { cancelGuestStay } from "./tenancy-actions";

// The bin beside a guest whose bill is unpaid: asks once, then the bill is
// void and the room free again.
export function DeleteGuest({ stayId, name }: { stayId: string; name: string }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} aria-label={t("Hapus", "Delete") + ": " + name} title={t("Hapus", "Delete")} className="key key-plain key-danger key-small -my-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  return (
    <span className="flex basis-full flex-wrap items-center gap-2">
      <span className="text-stone-700">{t("Hapus tamu ini dan tagihannya?", "Delete this guest and the bill?")}</span>
      <button type="button" disabled={pending} onClick={() => start(async () => setError((await cancelGuestStay(stayId)).error))} className="key key-red key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
        {pending ? t("Menghapus…", "Deleting…") : t("Hapus", "Delete")}
      </button>
      <button type="button" disabled={pending} onClick={() => setAsking(false)} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Batal", "Cancel")}</button>
      {error && <span role="alert" className="basis-full text-red-700">{error}</span>}
    </span>
  );
}
