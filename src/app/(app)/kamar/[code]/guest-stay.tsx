"use client";

import { Select } from "@/components/select";
import { EditSettingLink } from "@/components/edit-setting-link";
import { useActionState, useState, type ReactNode } from "react";
import { MessageCircle, Minus, Moon, Plus, UserRound } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { keepOnError } from "@/lib/submit";
import { DateInput, Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { BlurredAmount } from "@/components/money-blur";
import { rupiahText } from "@/lib/money-client";
import { locale } from "@/lib/i18n-shared";
import { DeleteGuest } from "./guest-delete";
import { recordGuestStay, type GuestState } from "./tenancy-actions";

type Stay = { id: string; start_date: string; nights: number; rate: number; note: string | null; room: string | null; people: number | null; paid: boolean | null };
// A friend or relative in another, empty room, by the day. A price of null or 0 = not offered.
type Other = { rooms: string[]; one: number | null; two: number | null };

const initial: GuestState = { error: null };

// A row of choices of which one is on, like a switch.
export function Choice<V extends string>({ name, value, options, onPick }: { name: string; value: V; options: readonly (readonly [V, string])[]; onPick: (v: V) => void }) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-seg p-1">
      {options.map(([v, label]) => (
        <label key={v} className={"flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold has-focus-visible:ring-2 has-focus-visible:ring-brand " + (value === v ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600")}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)} className="sr-only" />
          {label}
        </label>
      ))}
    </div>
  );
}

// "− 🌙🌙 +": a number with its little pictures; past five only the number.
export function Stepper({ name, label, value, max, onChange, icon, unit }: { name: string; label: string; value: number; max: number; onChange: (n: number) => void; icon: ReactNode; unit: string }) {
  const t = useT();
  const button = "key key-plain key-small grid h-11 w-10 shrink-0 place-items-center rounded-lg";
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-sm font-medium text-stone-700">{label}</p>
      <div className="flex items-center justify-between rounded-xl bg-white ring-1 ring-stone-300">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={t("Kurangi", "Less") + ": " + label} className={button}><Minus className="h-4 w-4" aria-hidden="true" /></button>
        <span aria-live="polite" className="min-w-0 text-center leading-none">
          <span className="block font-display text-base font-bold tabular-nums">{value} <span className="text-xs font-semibold text-stone-600">{unit}</span></span>
          <span aria-hidden="true" className="mt-1 flex h-3 justify-center gap-px text-gold-600">{value <= 5 && Array.from({ length: value }, (_, i) => <span key={i}>{icon}</span>)}</span>
        </span>
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t("Tambah", "More") + ": " + label} className={button}><Plus className="h-4 w-4" aria-hidden="true" /></button>
        <input type="hidden" name={name} value={value} />
      </div>
    </div>
  );
}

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
  rate: number | null; // per night per person; null = staff, no amounts
  stays: Stay[];
  other: Other | null; // null = not in the database yet
}) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(recordGuestStay.bind(null, code, tenancyId), initial);
  const [shownFor, setShownFor] = useState<GuestState | null>(null);
  const justSaved = Boolean(state.ok) && state !== shownFor;
  const [where, setWhere] = useState<"own" | "other">("own");
  const [nights, setNights] = useState(1);
  const [people, setPeople] = useState(1);
  const [paid, setPaid] = useState<"" | "cash" | "transfer">("");
  const away = where === "other";
  const priced = Boolean(other?.one || other?.two);
  // Another room has a price for one and for two people; the tenant's own room
  // is counted per person.
  const each = away ? (people === 1 ? other?.one : other?.two) ?? 0 : rate ?? 0;
  const total = each * nights * (away ? 1 : people);
  const ready = !away || (priced && Boolean(other?.rooms.length) && each > 0);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const persons = (n: number) => t(`${n} orang`, `${n} ${n === 1 ? "person" : "people"}`);
  const hint = "rounded-lg bg-gold-100 px-3 py-2 text-sm text-gold-700";

  return (
    <section aria-labelledby="tamu" className="mt-6 border-t border-stone-200 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="tamu" className="flex items-center gap-2 text-base">
          <Moon className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          {t("Tamu menginap", "Overnight guests")}
        </h3>
        <span className="flex items-center gap-1 text-sm text-stone-600">
          {rate === null ? <BlurredAmount sample="Rp00.000" /> : rate > 0 ? `${rupiahText(rate)} ${t("/malam/orang", "/night/person")}` : t("Harga belum diisi", "No price yet")}
          {rate !== null && <EditSettingLink href="/pengaturan?tab=harga#s-fees" what={t("biaya tamu", "the guest fee")} />}
        </span>
      </div>

      {stays.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
          {stays.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-3 px-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 text-stone-800">
                <span className="font-semibold">{fmt(s.start_date)}</span>, {s.room ? t(`${s.nights} hari`, `${s.nights} day${s.nights === 1 ? "" : "s"}`) : t(`${s.nights} malam`, `${s.nights} night${s.nights === 1 ? "" : "s"}`)}
                {s.people && `, ${persons(s.people)}`}
                {(s.room || s.note) && <span className="block text-xs text-stone-600">{[s.room && t(`Kerabat di kamar ${s.room}`, `Relative in room ${s.room}`), s.note].filter(Boolean).join(" · ")}</span>}
              </span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums text-stone-900">{rate !== null ? rupiahText(s.rate * s.nights * (s.room ? 1 : s.people ?? 1)) : <BlurredAmount sample="Rp000.000" />}</span>
                {s.paid !== null && <span className={"block text-xs font-semibold " + (s.paid ? "text-emerald-700" : "text-gold-700")}>{s.paid ? t("Sudah dibayar", "Paid") : t("Belum dibayar", "Not paid")}</span>}
              </span>
              {rate !== null && s.paid === false && <DeleteGuest stayId={s.id} name={fmt(s.start_date)} />}
            </li>
          ))}
        </ul>
      )}

      {justSaved && state.ok && (
        <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <p>{state.ok}</p>
          {state.wa && (
            <a href={state.wa} target="_blank" rel="noopener noreferrer" className="key key-green key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              {t("Kirim ke WhatsApp", "Send on WhatsApp")}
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
            setNights(1);
            setPeople(1);
            setWhere("own");
            setPaid("");
          }}
          className="key key-plain key-small mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("Catat tamu menginap", "Record an overnight guest")}
        </button>
      ) : (
        <form onSubmit={keepOnError(action)} className="mt-3 space-y-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200 sm:p-4">
          {other && (
            <Choice name="where" value={where} onPick={(v) => { setWhere(v); setPeople(v === "other" && !other.one ? 2 : 1); }} options={[["own", t("Di kamar ini", "In this room")], ["other", t("Kamar lain (kerabat)", "Another room (relative)")]]} />
          )}
          {away && other && (!priced ? (
            <p className={hint}>
              {t("Harga per hari belum diisi.", "The price per day isn't set yet.")}{" "}
              {rate !== null && <a href="/pengaturan?tab=harga#s-fees" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Isi di Pengaturan", "Set it in Settings")}</a>}
            </p>
          ) : other.rooms.length === 0 && <p className={hint}>{t("Tidak ada kamar kosong sekarang.", "There is no empty room right now.")}</p>)}
          <div className="grid grid-cols-2 gap-3 max-sm:[&_input[type=date]]:px-2">
            <Stepper name="nights" label={away ? t("Berapa hari", "How many days") : t("Berapa malam", "How many nights")} value={nights} max={31} onChange={setNights} icon={<Moon className="h-3 w-3 fill-current" />} unit={away ? t("hari", nights === 1 ? "day" : "days") : t("malam", nights === 1 ? "night" : "nights")} />
            <Stepper name="people" label={t("Berapa orang", "How many people")} value={people} max={away ? 2 : 10} onChange={setPeople} icon={<UserRound className="h-3 w-3 fill-current" />} unit={t("orang", people === 1 ? "person" : "people")} />
            <Field label={t("Mulai", "From")} htmlFor={`guest-start-${tenancyId}`} error={errorFor(state, "start")}>
              <DateInput id={`guest-start-${tenancyId}`} name="start" defaultValue={today} min={minDate} required invalid={invalidProps(state, "start")} />
            </Field>
            {away && other && other.rooms.length > 0 ? (
              <Field label={t("Kamar", "Room")} htmlFor={`guest-room-${tenancyId}`} error={errorFor(state, "room")}>
                <Select id={`guest-room-${tenancyId}`} name="room" required className={inputClass} {...invalidProps(state, "room")}>
                  {other.rooms.map((r) => <option key={r}>{r}</option>)}
                </Select>
              </Field>
            ) : (
              <Field label={t("Catatan", "Note")} htmlFor={`guest-note-${tenancyId}`}>
                <input id={`guest-note-${tenancyId}`} name="note" maxLength={60} placeholder={t("mis. ibu", "e.g. mother")} className={inputClass} />
              </Field>
            )}
          </div>
          {rate !== null && total > 0 && ready && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-emerald-50 px-3 py-2.5 text-emerald-900">
              <span className="text-xs tabular-nums">
                {away
                  ? `${nights} ${t("hari", nights === 1 ? "day" : "days")} × ${rupiahText(each)} (${persons(people)})`
                  : `${nights} ${t("malam", nights === 1 ? "night" : "nights")} × ${persons(people)} × ${rupiahText(each)}`}
              </span>
              <strong key={total} className="pop-number font-display text-xl tabular-nums">{rupiahText(total)}</strong>
            </div>
          )}
          {rate !== null && (
            <Choice name="paid" value={paid} onPick={setPaid} options={[["", t("Belum dibayar", "Not paid")], ["cash", t("Lunas tunai", "Paid cash")], ["transfer", t("Lunas transfer", "Paid by transfer")]]} />
          )}
          <FormError state={state} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending || !ready} className="key key-teal key-small min-h-11 flex-1 rounded-lg px-5 text-sm font-semibold sm:flex-none">
              {pending ? t("Menyimpan…", "Saving…") : paid ? t("Simpan, sudah lunas", "Save as paid") : t("Simpan dan tagih", "Save and bill")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
