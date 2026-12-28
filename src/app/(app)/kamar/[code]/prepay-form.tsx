"use client";

import { Select } from "@/components/select";
import { useActionState, useState, useTransition } from "react";
import { CalendarCheck } from "lucide-react";
import { useT, useLang } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, inputClass } from "@/components/form-fields";
import { formatDate, rupiah } from "@/lib/format";
import { AHEAD_MAX, termText } from "@/lib/rent-term";
import { quotePrepay, recordPrepay, type PrepayState } from "./discount-actions";

const initial: PrepayState = { error: null };

// Owner only: tenant pays several months at once. Pick 2–12 months, see the
// total as a receipt, then record it.
export function PrepayForm({ code, tenancyId, today, rules, term }: { code: string; tenancyId: string; today: string; rules: string; term: number }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState<number | null>(null);
  const [quote, setQuote] = useState<PrepayState | null>(null);
  const [checking, startCheck] = useTransition();
  const [state, action, pending] = useActionState(recordPrepay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<PrepayState | null>(null);
  const saved = Boolean(state.ok) && state !== shownFor;

  // `months` counts bills; in a kontrakan one bill can be a year.
  const long = (n: number) => (term === 1 ? t(`${n} bulan`, `${n} months`) : termText(n * term, t));
  function pick(n: number) {
    setMonths(n);
    setQuote(null);
    startCheck(async () => setQuote(await quotePrepay(code, tenancyId, n)));
  }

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
          className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold px-3"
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
        <label htmlFor="prepay-months" className="text-sm font-semibold text-stone-900">{t("Bayar di muka:", "Pay ahead:")}</label>
        <Select
          id="prepay-months"
          wrap="min-w-52"
          value={months ?? ""}
          onChange={(e) => e.target.value && pick(Number(e.target.value))}
          className={inputClass}
        >
          <option value="">{term === 1 ? t("Pilih jumlah bulan…", "Choose months…") : t("Pilih lamanya…", "Choose how long…")}</option>
          {Array.from({ length: 11 }, (_, i) => i + 2).filter((n) => n * term <= AHEAD_MAX).map((n) => <option key={n} value={n}>{long(n)}</option>)}
        </Select>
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
              <span className="font-display text-2xl font-bold tabular-nums text-stone-900">{rupiah(q.total)}</span>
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
            <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
              {pending ? t("Menyimpan…", "Saving…") : t(`Catat lunas ${long(months)}`, `Record ${long(months)} paid`)}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-3 text-sm font-semibold">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
      {!q && !checking && (
        <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-3 text-sm font-semibold">
          {t("Batal", "Cancel")}
        </button>
      )}
    </div>
  );
}
