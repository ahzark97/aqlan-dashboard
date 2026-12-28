"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { cancelGuestStay } from "./tenancy-actions";

// The bin beside a guest whose bill is unpaid: asks once, then the bill is
// void and the room free again.
export function DeleteGuest({ stayId, name }: { stayId: string; name: string }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" disabled={pending} aria-label={t("Hapus", "Delete") + ": " + name} title={t("Hapus", "Delete")} className="key key-plain key-danger key-small -my-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg"
        onClick={() => ask({ title: t("Hapus tamu ini dan tagihannya?", "Delete this guest and the bill?"), body: name, yes: t("Ya, hapus", "Yes, delete"), run: () => start(async () => setError((await cancelGuestStay(stayId)).error)) })}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
      {error && <span role="alert" className="basis-full text-sm text-red-700">{error}</span>}
      {popup}
    </>
  );
}
