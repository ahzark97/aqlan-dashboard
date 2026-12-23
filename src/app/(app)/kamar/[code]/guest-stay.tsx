"use client";

import { EditSettingLink } from "@/components/edit-setting-link";
import { useActionState, useState } from "react";
import { MessageCircle, Moon, Plus } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { BlurredAmount } from "@/components/money-blur";
import { rupiahText } from "@/lib/money-client";
import { locale } from "@/lib/i18n-shared";
import { recordGuestStay, type GuestState } from "./tenancy-actions";

type Stay = { id: string; start_date: string; nights: number; rate: number; note: string | null };

const initial: GuestState = { error: null };

// Overnight guests of a tenant: past stays and a short form to add one.
// Staff see the form and dates but no amounts.
export function GuestStays({
  code,
  tenancyId,
  today,
  minDate,
  rate,
  stays,
}: {
  code: string;
  tenancyId: string;
  today: string;
  minDate: string;
  rate: number | null; // null = staff, no amounts
  stays: Stay[];
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [nights, setNights] = useState("1");
  const [state, action, pending] = useActionState(recordGuestStay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<GuestState | null>(null);
  const justSaved = Boolean(state.ok) && state !== shownFor;
  const n = Number(nights);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

  return (
    <section aria-labelledby="tamu" className="mt-6 border-t border-stone-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="tamu" className="flex items-center gap-2 text-base font-semibold">
          <Moon className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          {t("Tamu menginap", "Overnight guests")}
        </h3>
        <span className="flex items-center gap-1 text-sm text-stone-600">
          {rate === null ? <BlurredAmount sample="Rp00.000" /> : rate > 0 ? `${rupiahText(rate)} ${t("per malam", "per night")}` : t("Biaya per malam belum diisi", "Nightly fee not set yet")}
          {rate !== null && <EditSettingLink href="/pengaturan?tab=harga#s-fees" what={t("biaya tamu", "the guest fee")} />}
        </span>
      </div>

      {stays.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
          {stays.map((s) => (
            <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 py-2.5 text-sm">
              <span className="text-stone-800">
                {fmt(s.start_date)}, {t(`${s.nights} malam`, `${s.nights} night${s.nights === 1 ? "" : "s"}`)}
                {s.note && <span className="text-stone-500"> · {s.note}</span>}
              </span>
              <span className="font-semibold tabular-nums text-stone-900">
                {rate !== null ? rupiahText(s.rate * s.nights) : <BlurredAmount sample="Rp000.000" />}
              </span>
            </li>
          ))}
        </ul>
      )}

      {justSaved && state.ok && (
        <div role="status" className="mt-3 space-y-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <p>{state.ok}</p>
          {state.wa && (
            <a
              href={state.wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t("Kirim info ke WA penghuni", "Send details to the tenant on WhatsApp")}
            </a>
          )}
        </div>
      )}

      {!open || justSaved ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setShownFor(state);
            setNights("1");
          }}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("Catat tamu menginap", "Record an overnight guest")}
        </button>
      ) : (
        <form onSubmit={keepOnError(action)} className="mt-3 space-y-4 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Malam pertama", "First night")} htmlFor={`guest-start-${tenancyId}`} error={errorFor(state, "start")}>
              <DateInput id={`guest-start-${tenancyId}`} name="start" defaultValue={today} min={minDate} required invalid={invalidProps(state, "start")} />
            </Field>
            <Field label={t("Jumlah malam", "Nights")} htmlFor={`guest-nights-${tenancyId}`} error={errorFor(state, "nights")}>
              <input
                id={`guest-nights-${tenancyId}`}
                name="nights"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                required
                value={nights}
                onChange={(e) => setNights(e.target.value)}
                className={inputClass}
                {...invalidProps(state, "nights")}
              />
            </Field>
          </div>
          <Field label={t("Catatan (opsional)", "Note (optional)")} htmlFor={`guest-note-${tenancyId}`}>
            <input id={`guest-note-${tenancyId}`} name="note" maxLength={60} placeholder={t("mis. ibu dari Bandung", "e.g. mother from Bandung")} className={inputClass} />
          </Field>
          {rate !== null && rate > 0 && Number.isInteger(n) && n >= 1 && n <= 31 && (
            <p className="text-sm text-stone-700">
              {t("Dibayar sebelum menginap:", "Paid before the stay:")}{" "}
              <strong className="font-display text-base tabular-nums">{rupiahText(rate * n)}</strong>{" "}
              <span className="text-stone-500">({n} × {rupiahText(rate)})</span>
            </p>
          )}
          <FormError state={state} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60"
            >
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan dan tagih", "Save and bill")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50"
            >
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
