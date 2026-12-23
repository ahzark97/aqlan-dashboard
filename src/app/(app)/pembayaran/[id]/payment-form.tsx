"use client";

import { useT } from "@/components/lang-provider";
import { useActionState, useEffect, useRef, useState } from "react";
import { focusField, keepOnError } from "@/lib/submit";
import { shrinkImage } from "@/lib/shrink-image";
import { parseRupiahClient, rupiahText } from "@/lib/money-client";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { recordPayment, voidPayment, type PayState, type VoidState } from "./actions";
import { EWALLETS, FORM_METHODS, methodName } from "@/lib/pay-methods";

export function PaymentForm({
  invoiceId,
  remaining,
  today,
  dpAmount,
}: {
  invoiceId: string;
  remaining: number;
  today: string;
  dpAmount: number | null; // offered as a shortcut on a booking's first-month bill
}) {
  const [serverState, action, pending] = useActionState(recordPayment.bind(null, invoiceId), { error: null } as PayState);
  const [local, setLocal] = useState<PayState | null>(null);
  const state = local ?? serverState;
  const [preparing, setPreparing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [method, setMethod] = useState<(typeof FORM_METHODS)[number]>("transfer");
  const amountRef = useRef<HTMLDivElement>(null);
  useEffect(() => focusField(serverState.field), [serverState]);
  const t = useT();

  function setAmount(value: number) {
    const input = amountRef.current?.querySelector("input");
    if (input) input.value = value.toLocaleString("id-ID");
  }

  async function prepare(data: FormData) {
    setLocal(null);
    const amount = parseRupiahClient(data.get("amount"));
    const fail = (error: string, field: string) => {
      setLocal({ error, field });
      focusField(field);
      return null;
    };
    if (!amount) return fail(t("Isi jumlah yang dibayar.", "Enter the amount paid."), "amount");
    if (amount > remaining) return fail(t(`Paling banyak ${rupiahText(remaining)} (sisa tagihan).`, `At most ${rupiahText(remaining)} (what is left on the bill).`), "amount");
    const proof = data.get("proof");
    if (proof instanceof File && proof.size > 0) {
      setPreparing(true);
      try {
        data.set("proof", await shrinkImage(proof));
      } finally {
        setPreparing(false);
      }
    }
    return data;
  }

  return (
    <form onSubmit={keepOnError(action, prepare)} className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-stone-800">{t("Cara bayar", "Paid by")}</legend>
        <input type="hidden" name="method" value={method} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FORM_METHODS.map((m) => (
            <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)}
              className={"min-h-11 rounded-lg px-3 text-sm font-semibold ring-1 transition-colors " +
                (method === m ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-50")}>
              {methodName(m, null, t)}
            </button>
          ))}
        </div>
        {method === "ewallet" && (
          <div className="mt-3 max-w-xs">
            <Field label={t("E-wallet apa? (opsional)", "Which e-wallet? (optional)")} htmlFor="method_label">
              <input id="method_label" name="method_label" list="ewallet-names" maxLength={30} autoComplete="off" placeholder="GoPay" className={inputClass} />
            </Field>
            <datalist id="ewallet-names">{EWALLETS.map((e) => <option key={e} value={e} />)}</datalist>
          </div>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div ref={amountRef}>
          <Field label={t("Jumlah dibayar", "Amount paid")} htmlFor="amount" error={errorFor(state, "amount")}>
            <MoneyInput id="amount" name="amount" defaultValue={remaining} invalid={invalidProps(state, "amount")} />
          </Field>
          {dpAmount && dpAmount < remaining && (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => setAmount(dpAmount)}
                className="min-h-11 rounded-lg bg-gold-50 px-4 text-sm font-semibold text-gold-700 ring-1 ring-gold-300 hover:bg-gold-100">
                DP {rupiahText(dpAmount)}
              </button>
              <button type="button" onClick={() => setAmount(remaining)}
                className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50">
                {t("Lunas", "Full")} {rupiahText(remaining)}
              </button>
            </div>
          )}
        </div>
        <Field label={t("Tanggal bayar", "Date paid")} htmlFor="paid_on" error={errorFor(state, "paid_on")}>
          <DateInput id="paid_on" name="paid_on" required max={today} defaultValue={today} invalid={invalidProps(state, "paid_on")} />
        </Field>
        <Field label={t("Nama pengirim (opsional)", "Sender's name (optional)")} htmlFor="payer_name">
          <input id="payer_name" name="payer_name" autoComplete="off" className={inputClass} />
        </Field>
        <Field label={t("Bukti bayar (opsional)", "Payment proof (optional)")} htmlFor="proof" error={errorFor(state, "proof")}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-stone-300 px-3.5 py-2.5 text-sm text-stone-700 hover:border-emerald-400 has-[input:focus-visible]:border-gold-500">
            <span className="truncate">{fileName ?? t("Pilih foto atau PDF", "Choose a photo or PDF")}</span>
            <input id="proof" name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
          </label>
        </Field>
      </div>
      <FormError state={state} />
      <button type="submit" disabled={pending || preparing}
        className="min-h-12 w-full rounded-lg bg-brand px-6 text-base font-semibold text-cream shadow-sm hover:bg-brand-hover disabled:opacity-60 sm:w-auto">
        {preparing ? t("Menyiapkan foto…", "Preparing photo…") : pending ? t("Menyimpan…", "Saving…") : t("Simpan pembayaran", "Save payment")}
      </button>
    </form>
  );
}

// Owner only: void a payment recorded by mistake, with a reason.
export function VoidPayment({ invoiceId, paymentId }: { invoiceId: string; paymentId: string }) {
  const [state, action, pending] = useActionState(voidPayment.bind(null, invoiceId, paymentId), { error: null } as VoidState);
  const [open, setOpen] = useState(false);
  const t = useT();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-sm font-semibold text-red-700 hover:underline">
        {t("Batalkan", "Void")}
      </button>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="mt-2 w-full space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
      <label htmlFor={`reason-${paymentId}`} className="block text-sm font-medium text-red-900">
        {t("Alasan pembatalan (mis. salah catat jumlah)", "Reason for voiding (e.g. wrong amount recorded)")}
      </label>
      <input id={`reason-${paymentId}`} name="reason" required minLength={3} autoFocus className={inputClass} />
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-snow hover:bg-danger-hover disabled:opacity-60">
          {pending ? t("Membatalkan…", "Voiding…") : t("Ya, batalkan pembayaran", "Yes, void payment")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300">
          {t("Tidak jadi", "Keep it")}
        </button>
      </div>
    </form>
  );
}
