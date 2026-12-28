"use client";

import { useTransition } from "react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { removeSignature } from "./actions";

export function RemoveSignature() {
  const t = useT();
  const [ask, popup] = useAsk();
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" disabled={busy} className="key key-plain key-danger key-small min-h-11 rounded-lg px-3 text-sm font-semibold"
        onClick={() => ask({ title: t("Hapus tanda tangan?", "Remove your signature?"), body: t("Kwitansi berikutnya tidak bertanda tangan sampai Anda membuat yang baru.", "New receipts go unsigned until you add another one."), yes: t("Ya, hapus", "Yes, remove"), run: () => start(() => removeSignature()) })}>
        {t("Hapus tanda tangan", "Remove signature")}
      </button>
      {popup}
    </>
  );
}
