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
import { ConfirmCancel } from "./relative-cancel";
import { recordGuestStay, type GuestState } from "./tenancy-actions";

type Stay = { id: string; start_date: string; nights: number; rate: number; note: string | null; room: string | null; people: number | null };
// A friend or relative in another, empty room, by the day. A price of null or 0 = not offered.
type Other = { rooms: string[]; one: number | null; two: number | null };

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
  other,
}: {
  code: string;
  tenancyId: string;
  today: string;
  minDate: string;
  rate: number | null; // null = staff, no amounts
  stays: Stay[];
  other: Other | null; // null = not in the database yet
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [nights, setNights] = useState("1");
  const [state, action, pending] = useActionState(recordGuestStay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<GuestState | null>(null);
  const justSaved = Boolean(state.ok) && state !== shownFor;
  const n = Number(nights);
  const [where, setWhere] = useState<"own" | "other">("own");
  const [people, setPeople] = useState<1 | 2>(1);
  const away = where === "other";
  const priced = Boolean(other?.one || other?.two);
  const perDay = away ? (people === 1 ? other?.one : other?.two) ?? 0 : rate ?? 0;
  const pick = (on: boolean) => "flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-semibold has-focus-visible:ring-2 has-focus-visible:ring-brand " + (on ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600");
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

  return (
    <section aria-labelledby="tamu" className="mt-6 border-t border-stone-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="tamu" className="flex items-center gap-2 text-base">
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
                {fmt(s.start_date)}, {s.room ? t(`${s.nights} hari`, `${s.nights} day${s.nights === 1 ? "" : "s"}`) : t(`${s.nights} malam`, `${s.nights} night${s.nights === 1 ? "" : "s"}`)}
                {!s.room && s.people && `, ${t(`${s.people} orang`, `${s.people} ${s.people === 1 ? "person" : "people"}`)}`}
                {s.room && <span className="font-semibold"> · {t(`kerabat di kamar ${s.room}, ${s.people} orang`, `relative in room ${s.room}, ${s.people} ${s.people === 1 ? "person" : "people"}`)}</span>}
                {s.note && <span className="text-stone-500"> · {s.note}</span>}
              </span>
              <span className="font-semibold tabular-nums text-stone-900">
                {rate !== null ? rupiahText(s.rate * s.nights) : <BlurredAmount sample="Rp000.000" />}
              </span>
              {s.room && rate !== null && <ConfirmCancel stayId={s.id} room={s.room} />}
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
            setWhere("own");
            setPeople(other?.one ? 1 : 2);
          }}
          className="key key-plain key-small mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("Catat tamu menginap", "Record an overnight guest")}
        </button>
      ) : (
        <form onSubmit={keepOnError(action)} className="mt-3 space-y-4 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          {other && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-stone-700">{t("Menginap di", "Staying in")}</legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-seg p-1">
                {([["own", t("Kamar ini", "This room")], ["other", t("Kamar lain", "Another room")]] as const).map(([v, label]) => (
                  <label key={v} className={pick(where === v)}>
                    <input type="radio" name="where" value={v} checked={where === v} onChange={() => setWhere(v)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
              {away && <p className="mt-1.5 text-xs text-stone-600">{t("Untuk rekan, adik, atau kerabat penghuni. Tagihannya ke penghuni ini.", "For the tenant's friend, sibling or relative. This tenant gets the bill.")}</p>}
            </fieldset>
          )}
          {away && other && (!priced ? (
            <p className="rounded-lg bg-gold-100 px-3 py-2 text-sm text-gold-700">
              {t("Harga per hari belum diisi.", "The price per day isn't set yet.")}{" "}
              {rate !== null && <a href="/pengaturan?tab=harga#s-fees" className="font-semibold underline">{t("Isi di Pengaturan", "Set it in Settings")}</a>}
            </p>
          ) : other.rooms.length === 0 ? (
            <p className="rounded-lg bg-gold-100 px-3 py-2 text-sm text-gold-700">{t("Tidak ada kamar kosong sekarang.", "There is no empty room right now.")}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Kamar", "Room")} htmlFor={`guest-room-${tenancyId}`} error={errorFor(state, "room")}>
                <select id={`guest-room-${tenancyId}`} name="room" required className={inputClass} {...invalidProps(state, "room")}>
                  {other.rooms.map((r) => <option key={r}>{r}</option>)}
                </select>
              </Field>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-stone-700">{t("Jumlah orang", "People")}</legend>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-seg p-1">
                  {([1, 2] as const).map((p) => (
                    <label key={p} className={pick(people === p) + ((p === 1 ? other.one : other.two) ? "" : " opacity-50")}>
                      <input type="radio" name="people" value={p} checked={people === p} disabled={!(p === 1 ? other.one : other.two)} onChange={() => setPeople(p)} className="sr-only" />
                      {p === 1 ? t("Sendiri", "One") : t("Berdua", "Two")}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          ))}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={away ? t("Mulai tanggal", "From") : t("Malam pertama", "First night")} htmlFor={`guest-start-${tenancyId}`} error={errorFor(state, "start")}>
              <DateInput id={`guest-start-${tenancyId}`} name="start" defaultValue={today} min={minDate} required invalid={invalidProps(state, "start")} />
            </Field>
            <Field label={away ? t("Jumlah hari", "Days") : t("Jumlah malam", "Nights")} htmlFor={`guest-nights-${tenancyId}`} error={errorFor(state, "nights")}>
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
          {!away && (
            <Field label={t("Jumlah orang", "People")} htmlFor={`guest-people-${tenancyId}`} error={errorFor(state, "people")}>
              <input id={`guest-people-${tenancyId}`} name="people" type="number" inputMode="numeric" min={1} max={10} required defaultValue={1} className={inputClass} {...invalidProps(state, "people")} />
            </Field>
          )}
          <Field label={t("Catatan (opsional)", "Note (optional)")} htmlFor={`guest-note-${tenancyId}`}>
            <input id={`guest-note-${tenancyId}`} name="note" maxLength={60} placeholder={t("mis. ibu dari Bandung", "e.g. mother from Bandung")} className={inputClass} />
          </Field>
          {rate !== null && perDay > 0 && Number.isInteger(n) && n >= 1 && n <= 31 && (
            <p className="text-sm text-stone-700">
              {t("Dibayar sebelum menginap:", "Paid before the stay:")}{" "}
              <strong className="font-display text-base tabular-nums">{rupiahText(perDay * n)}</strong>{" "}
              <span className="text-stone-500">({n} × {rupiahText(perDay)})</span>
            </p>
          )}
          <FormError state={state} />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending || (away && (!priced || !other?.rooms.length))}
              className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold"
            >
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan dan tagih", "Save and bill")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold"
            >
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
