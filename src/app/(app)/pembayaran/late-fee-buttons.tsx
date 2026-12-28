"use client";

import { useActionState, useState, useTransition } from "react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { inputClass } from "@/components/form-fields";
import { rupiah } from "@/lib/format";
import { chargeLateFee, waiveLateFee, type FeeState } from "./late-fee-actions";
import { keepOnError } from "@/lib/submit";

export function ChargeFeeButton({ rentInvoiceId, amount, refresh }: { rentInvoiceId: string; amount: number; refresh: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [state, setState] = useState<FeeState>({ ok: null, error: null });
  const [ask, popup] = useAsk();
  if (state.ok) return <p role="status" className="text-sm font-semibold text-emerald-800">{state.ok}</p>;
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => ask({ title: refresh ? t(`Perbarui denda jadi ${rupiah(amount)}?`, `Update the fee to ${rupiah(amount)}?`) : t(`Tagih denda ${rupiah(amount)}?`, `Charge a ${rupiah(amount)} late fee?`), body: t("Dendanya masuk ke tagihan penghuni. Bisa Anda hapus lagi dengan alasan.", "The fee goes on the tenant's bills. You can remove it again with a reason."), yes: refresh ? t("Ya, perbarui", "Yes, update") : t("Ya, tagih", "Yes, charge"), run: () => start(async () => setState(await chargeLateFee(rentInvoiceId))) })}
        className="key key-red key-small min-h-11 rounded-lg px-4 text-sm font-semibold"
      >
        {pending ? t("Menyimpan…", "Saving…") : refresh ? t(`Perbarui jadi ${rupiah(amount)}`, `Update to ${rupiah(amount)}`) : t(`Tagih denda ${rupiah(amount)}`, `Charge fee ${rupiah(amount)}`)}
      </button>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {popup}
    </div>
  );
}

export function WaiveFee({ feeId }: { feeId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(waiveLateFee.bind(null, feeId), { ok: null, error: null } as FeeState);
  if (state.ok) return <p role="status" className="text-sm font-semibold text-emerald-800">{state.ok}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="key key-plain key-danger key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">
        {t("Hapus denda", "Remove fee")}
      </button>
    );
  }
  return (
    <form action={action} onSubmit={keepOnError(action)} className="space-y-2 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <label className="block text-sm font-semibold text-stone-800">
        {t("Alasan denda dihapus", "Why the fee is removed")}
        <input name="reason" required maxLength={200} className={inputClass + " mt-1"} placeholder={t("mis. transfer sudah dikirim, bank telat", "e.g. transfer was sent, the bank was slow")} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="key key-red key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
          {pending ? t("Menyimpan…", "Saving…") : t("Hapus denda", "Remove fee")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
          {t("Batal", "Cancel")}
        </button>
      </div>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
