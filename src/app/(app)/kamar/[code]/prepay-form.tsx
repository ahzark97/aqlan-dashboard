"use client";

import { useActionState, useState, useTransition } from "react";
import { CalendarCheck } from "lucide-react";
import { useT, useLang } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, inputClass } from "@/components/form-fields";
import { formatDate, rupiah } from "@/lib/format";
import { quotePrepay, recordPrepay, type PrepayState } from "./discount-actions";

const initial: PrepayState = { error: null };

// Owner only: tenant pays several months at once. Tap a length, see the
// total as a receipt, then record it.
export function PrepayForm({ code, tenancyId, today, rules }: { code: string; tenancyId: string; today: string; rules: string }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState<number | null>(null);
  const [quote, setQuote] = useState<PrepayState | null>(null);
  const [checking, startCheck] = useTransition();
  const [state, action, pending] = useActionState(recordPrepay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<PrepayState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  function pick(n: number) {
    setMonths(n);
    setQuote(null);
    startCheck(async () => setQuote(await quotePrepay(code, tenancyId, n)));
  }

  const chip = (n: number) =>
    "min-h-11 rounded-full px-4 text-sm font-semibold ring-1 " +
    (months === n ? "bg-brand text-cream ring-brand" : "bg-white text-stone-700 ring-stone-200 hover:ring-emerald-600");

  if (!open || saved) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setMonths(null);
            setQuote(null);
            setShownFor(state);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-emerald-800 hover:bg-stone-50"
        >
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          {t("Bayar di muka", "Pay months ahead")}
        </button>
        {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }

  const q = quote?.quote && quote.months === months ? quote.quote : null;

  return (
    <div className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-stone-900">{t("Bayar di muka:", "Pay ahead:")}</span>
        {[3, 6, 12].map((n) => (
          <button key={n} type="button" onClick={() => pick(n)} className={chip(n)} aria-pressed={months === n}>
            {t(`${n} bln`, `${n} mo`)}
          </button>
        ))}
        <select
          aria-label={t("Lainnya", "Other")}
          value={months && ![3, 6, 12].includes(months) ? months : ""}
          onChange={(e) => e.target.value && pick(Number(e.target.value))}
          className={inputClass + " w-auto"}
        >
          <option value="">{t("Lainnya…", "Other…")}</option>
          {[2, 4, 5, 7, 8, 9, 10, 11].map((n) => <option key={n} value={n}>{t(`${n} bulan`, `${n} months`)}</option>)}
        </select>
      </div>
      <p className="text-xs text-stone-600">{rules}</p>
      {checking && <p className="text-sm text-stone-600">{t("Menghitung…", "Calculating…")}</p>}
      {quote?.error && <p role="alert" className="text-sm text-red-700">{quote.error}</p>}

      {q && months && (
        <form onSubmit={keepOnError(action)} className="space-y-3">
          <input type="hidden" name="months" value={months} />
          <div className="rounded-lg border border-dashed border-stone-300 bg-white p-3 text-sm">
            <p className="text-xs text-stone-500">{formatDate(q.firstDue, lang)} – {formatDate(q.lastDue, lang)}</p>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <span className="font-display text-2xl font-extrabold tabular-nums text-stone-900">{rupiah(q.total)}</span>
              {q.discount > 0 ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                  {t(`hemat ${rupiah(q.discount)}`, `save ${rupiah(q.discount)}`)}
                </span>
              ) : (
                <span className="text-xs text-stone-500">{t("tanpa potongan", "no discount")}</span>
              )}
            </div>
            {q.discount > 0 && <p className="text-xs text-stone-500 line-through">{rupiah(q.normal)}</p>}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="paid_on" className="sr-only">{t("Tanggal transfer", "Transfer date")}</label>
              <DateInput id="paid_on" name="paid_on" defaultValue={today} max={today} required />
            </div>
            <input name="reference" maxLength={80} aria-label={t("Catatan (opsional)", "Note (optional)")}
              placeholder={t("Catatan, mis. transfer BCA", "Note, e.g. BCA transfer")} className={inputClass} />
          </div>
          <label className="flex min-h-11 items-start gap-3 rounded-xl bg-gold-50 p-3 text-sm text-stone-800 ring-1 ring-gold-200">
            <input type="checkbox" name="no_refund" required className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
            {t("Penghuni tahu uangnya tidak dikembalikan kalau keluar lebih cepat.", "The tenant knows it isn't refunded if they leave early.")}
          </label>
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
              {pending ? t("Menyimpan…", "Saving…") : t(`Catat lunas ${months} bulan`, `Record ${months} months paid`)}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
      {!q && !checking && (
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
          {t("Batal", "Cancel")}
        </button>
      )}
    </div>
  );
}
