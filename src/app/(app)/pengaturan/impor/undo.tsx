"use client";

import { useState, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { undoImport } from "./actions";

export function UndoImport({ id, count }: { id: string; count: number }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" disabled={busy} className="key key-plain key-danger key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
        onClick={() => ask({ title: t("Batalkan impor ini?", "Undo this import?"), yes: t("Ya, batalkan", "Yes, undo it"), run: () => start(async () => setError(await undoImport(id))),
          body: t(`${count} penghuni dari impor ini keluar lagi dari Kozin, beserta tagihan dan kamar barunya. File Anda tidak berubah.`, `The ${count} tenants from this import leave Kozin again, with their bills and new rooms. Your own file doesn't change.`) })}>
        <Undo2 className="h-4 w-4" aria-hidden="true" />{busy ? t("Membatalkan…", "Undoing…") : t("Batalkan impor", "Undo import")}
      </button>
      {error && <span role="alert" className="max-w-xs text-right text-sm font-medium text-red-700">{error}</span>}
      {popup}
    </span>
  );
}
