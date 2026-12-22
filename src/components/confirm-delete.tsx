"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";

// A delete button that asks once more in place ("Yakin?") before it runs.
export function ConfirmDelete({
  onConfirm,
  label,
  question,
  compact = false,
}: {
  onConfirm: () => Promise<string | null | void>; // returns an error message, if any
  label: string;
  question: string;
  compact?: boolean;
}) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!asking) {
    return (
      <span className="inline-flex flex-col items-end">
        <button
          type="button"
          onClick={() => { setAsking(true); setError(null); }}
          aria-label={label}
          className={
            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50 " +
            (compact ? "min-w-11" : "px-3")
          }
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {!compact && t("Hapus", "Delete")}
        </button>
        {error && <span role="alert" className="max-w-56 text-right text-xs font-medium text-red-700">{error}</span>}
      </span>
    );
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center justify-end gap-1.5 rounded-lg bg-red-50 px-2 py-1">
      <span className="text-xs font-semibold text-red-800">{question}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const err = await onConfirm();
            setAsking(false);
            if (err) setError(err);
          })
        }
        className="min-h-11 rounded-lg bg-danger px-3 text-sm font-semibold text-snow hover:bg-danger-hover disabled:opacity-60"
      >
        {pending ? t("Menghapus…", "Deleting…") : t("Ya, hapus", "Yes, delete")}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-white">
        {t("Batal", "Cancel")}
      </button>
    </span>
  );
}
