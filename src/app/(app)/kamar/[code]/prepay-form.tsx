"use client";

import { useActionState, useState, useTransition } from "react";
import { useT, useLang } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, inputClass } from "@/components/form-fields";
import { formatDate, rupiah } from "@/lib/format";
import { quotePrepay, recordPrepay, type PrepayState } from "./discount-actions";

const initial: PrepayState = { error: null };

// Owner only: tenant pays several months at once. Preview first, then record.
export function PrepayForm({ code, tenancyId, today, rules }: { code: string; tenancyId: string; today: string; rules: string }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState(6);
  const [quote, setQuote] = useState<PrepayState | null>(null);
  const [checking, startCheck] = useTransition();
  const [state, action, pending] = useActionState(recordPrepay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<PrepayState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  if (!open || saved) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setQuote(null);
            setShownFor(state);
          }}
          className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-emerald-800 underline underline-offset-2 hover:bg-stone-50"
        >
          {t("Bayar di muka", "Pay months ahead")}
        </button>
        {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }

  const q = quote?.quote && quote.months === months ? quote.quote : null;

  return (
    <div className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <p className="text-sm font-semibold text-stone-900">{t("Bayar beberapa bulan sekaligus", "Pay several months at once")}</p>
      {rules && <p className="text-xs text-stone-600">{rules}</p>}
      <div className="flex flex-wrap items-end gap-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium text-stone-700">{t("Berapa bulan", "How many months")}</span>
          <select
            value={months}
            onChange={(e) => {
              setMonths(Number(e.target.value));
              setQuote(null);
            }}
            className={inputClass + " max-w-40"}
          >
            {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>{t(`${n} bulan`, `${n} months`)}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={checking}
          onClick={() => startCheck(async () => setQuote(await quotePrepay(code, tenancyId, months)))}
          className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-60"
        >
          {checking ? t("Menghitung…", "Calculating…") : t("Hitung total", "Calculate total")}
        </button>
      </div>
      {quote?.error && <p role="alert" className="text-sm text-red-700">{quote.error}</p>}

      {q && (
        <form onSubmit={keepOnError(action)} className="space-y-3">
          <input type="hidden" name="months" value={months} />
          <dl className="space-y-1 rounded-lg bg-white p-3 text-sm ring-1 ring-stone-200">
            <div className="flex justify-between gap-4">
              <dt className="text-stone-600">{t("Periode", "Period")}</dt>
              <dd className="text-right font-medium text-stone-900">{formatDate(q.firstDue, lang)} – {formatDate(q.lastDue, lang)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-stone-600">{t("Sewa normal", "Normal rent")}</dt>
              <dd className="tabular-nums text-stone-900">{rupiah(q.normal)}</dd>
            </div>
            {q.discount > 0 && (
              <div className="flex justify-between gap-4 text-emerald-800">
                <dt>{t("Potongan", "Discount")}</dt>
                <dd className="tabular-nums">−{rupiah(q.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-stone-100 pt-1 font-semibold">
              <dt>{t("Total dibayar", "Total to pay")}</dt>
              <dd className="tabular-nums">{rupiah(q.total)}</dd>
            </div>
          </dl>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="paid_on" className="text-sm font-medium text-stone-700">{t("Tanggal transfer", "Transfer date")}</label>
              <DateInput id="paid_on" name="paid_on" defaultValue={today} max={today} required />
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">{t("Catatan (opsional)", "Note (optional)")}</span>
              <input name="reference" maxLength={80} placeholder={t("Contoh: transfer BCA", "Example: BCA transfer")} className={inputClass} />
            </label>
          </div>
          <label className="flex min-h-11 items-start gap-3 rounded-xl bg-gold-50 p-3 text-sm text-stone-800 ring-1 ring-gold-200">
            <input type="checkbox" name="no_refund" required className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
            {t(
              "Penghuni sudah tahu: uang bayar di muka tidak dikembalikan kalau keluar lebih cepat.",
              "The tenant knows: prepaid money is not refunded if they leave early.",
            )}
          </label>
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
              {pending ? t("Menyimpan…", "Saving…") : t(`Catat lunas ${months} bulan`, `Record ${months} months paid`)}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
      {!q && (
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100">
          {t("Batal", "Cancel")}
        </button>
      )}
    </div>
  );
}
