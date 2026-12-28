"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";

// A delete button that asks in a popup before it runs.
export function ConfirmDelete({
  onConfirm,
  label,
  question,
  compact = false,
}: {
  onConfirm: () => Promise<string | null | void>; // returns an error message, if any
  label: string;
  question?: string; // what else happens, when there is something to say
  compact?: boolean;
}) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          ask({ title: label + "?", body: question ?? t("Tidak bisa dibatalkan.", "This can't be undone."), yes: t("Ya, hapus", "Yes, delete"), run: () => start(async () => setError((await onConfirm()) ?? null)) });
        }}
        aria-label={label}
        className={"key key-plain key-danger key-small inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold " + (compact ? "min-w-11" : "")}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {pending ? t("Menghapus…", "Deleting…") : !compact && t("Hapus", "Delete")}
      </button>
      {error && <span role="alert" className="max-w-56 text-right text-xs font-medium text-red-700">{error}</span>}
      {popup}
    </span>
  );
}
