"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput } from "@/components/form-fields";
import { changeDueDate, type DueState } from "./tenancy-actions";

const initial: DueState = { error: null };

// "Ubah" next to the due day: pick the date the next unpaid rent is due.
export function DueDateForm({ code, tenancyId, current }: { code: string; tenancyId: string; current: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(changeDueDate.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<DueState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  if (!open || saved) {
    return (
      <span className="ml-2 inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setShownFor(state);
          }}
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-emerald-800 underline underline-offset-2 hover:bg-stone-50"
        >
          {t("Ubah", "Change")}
        </button>
        {saved && (
          <span role="status" className="text-sm font-normal text-emerald-800">
            {state.ok}
          </span>
        )}
      </span>
    );
  }

  return (
    <form onSubmit={keepOnError(action)} className="mt-2 space-y-2 rounded-xl bg-stone-50 p-3 font-normal ring-1 ring-stone-200">
      <label htmlFor={`due-${tenancyId}`} className="block text-sm text-stone-700">
        {t("Tagihan sewa berikutnya jatuh tempo tanggal", "Next rent bill is due on")}
      </label>
      <DateInput id={`due-${tenancyId}`} name="due" defaultValue={current} required />
      <p className="text-xs text-stone-500">
        {t(
          "Tagihan yang belum dibayar ikut pindah ke tanggal ini, lalu setiap bulan di tanggal yang sama. Yang sudah lunas tidak berubah.",
          "Unpaid bills move to this date, then the same day every month. Paid bills don't change.",
        )}
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50">
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}
