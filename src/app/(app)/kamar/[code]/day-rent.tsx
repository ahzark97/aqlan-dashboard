"use client";

import { useActionState, useState, useTransition } from "react";
import { CalendarDays, IdCard, Moon, Plus, UserRound } from "lucide-react";
import { DateInput, Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { Popup } from "@/components/popup";
import { SendFile } from "@/components/send-file";
import { shortDate } from "@/lib/format";
import { rupiahText } from "@/lib/money-client";
import { FORM_METHODS, methodName } from "@/lib/pay-methods";
import { shrinkImage } from "@/lib/shrink-image";
import { waChat } from "@/lib/wa-link";
import { dayMessage } from "@/lib/day-receipt";
import { bookDayRent, cancelDayRent, type DayState } from "./day-rent-actions";
import { Choice, Stepper } from "./guest-stay";

export type DayStay = { id: string; name: string; whatsapp: string; people: number; from: string; until: string; days: number; amount: number | null; receipt: boolean; ktp: string | null };

// An empty room by the day (docs/DAY-RENT-SPEC.md): who has it, and for owner
// and admin a form to record a guest who paid.
export function DayRent({ code, today, one, two, stays, runs }: { code: string; today: string; one: number | null; two: number | null; stays: DayStay[]; runs: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const offered = runs && Boolean(one || two);
  if (!offered && !stays.length) return null;
  return (
    <section aria-labelledby="harian" className="slab space-y-3 rounded-2xl bg-white p-5">
      <h2 id="harian" className="flex items-center gap-2 text-lg"><CalendarDays className="h-5 w-5 text-emerald-700" aria-hidden="true" />{t("Sewa harian", "By the day")}</h2>
      {stays.length > 0 && <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">{stays.map((s) => <Row key={s.id} s={s} code={code} today={today} runs={runs} />)}</ul>}
      {ok && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {offered && !open && (
        <button type="button" onClick={() => { setOpen(true); setOk(null); }} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"><Plus className="h-4 w-4" aria-hidden="true" />{t("Catat tamu harian", "Record a day guest")}</button>
      )}
      {offered && open && <Form code={code} today={today} one={one} two={two} onDone={(text) => { setOpen(false); setOk(text); }} />}
    </section>
  );
}

function Row({ s, code, today, runs }: { s: DayStay; code: string; today: string; runs: boolean }) {
  const t = useT(), lang = useLang();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const cancel = (keep: boolean) => { setAsking(false); start(async () => setError(await cancelDayRent(s.id, keep).catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again.")))); };
  const small = "key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ";
  return (
    <li className="space-y-2 px-3 py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0"><span className="block truncate font-semibold text-stone-900">{s.name}{s.from <= today && <span className="ml-2 inline-block rounded-full bg-cat-pay px-2 py-0.5 align-middle text-xs font-semibold text-cat-pay-ink">{t("Sekarang", "Now")}</span>}</span>
          <span className="text-stone-600">{shortDate(s.from, lang)} – {shortDate(s.until, lang)}, {t(`${s.days} hari`, `${s.days} day${s.days === 1 ? "" : "s"}`)}, {t(`${s.people} orang`, `${s.people} ${s.people === 1 ? "person" : "people"}`)}</span></p>
        {s.amount !== null && <p className="shrink-0 text-right"><span className="block font-semibold tabular-nums">{rupiahText(s.amount)}</span><span className="text-xs font-semibold text-emerald-700">{t("Lunas", "Paid")}</span></p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {s.amount !== null && s.receipt && <SendFile href={`/pembayaran/harian/${s.id}/pdf`} label={t("Kwitansi PDF", "Receipt PDF")} {...dayMessage({ ...s, room: code, amount: s.amount })} className={small} />}
        <a href={waChat(s.whatsapp, "")} target="_blank" rel="noopener noreferrer" className={small}>{t("Chat WhatsApp", "WhatsApp chat")}</a>
        {s.ktp && <a href={s.ktp} target="_blank" rel="noopener" className={small}><IdCard className="h-4 w-4" aria-hidden="true" />{t("Foto KTP", "ID photo")}</a>}
        {runs && <button type="button" disabled={busy} onClick={() => setAsking(true)} className={small + "key-danger"}>{busy ? t("Membatalkan…", "Cancelling…") : t("Batalkan", "Cancel stay")}</button>}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {asking && (
        <Popup title={t(`Batalkan sewa ${s.name}?`, `Cancel ${s.name}'s stay?`)} onClose={() => setAsking(false)}>
          <p className="text-sm text-stone-700">{t("Kamarnya langsung kosong lagi untuk tanggal itu. Uangnya bagaimana?", "The room is free again for those days. What about the money?")}</p>
          <div className="mt-4 grid gap-2">
            <button type="button" autoFocus onClick={() => setAsking(false)} className="key key-plain key-small min-h-11 rounded-xl px-4 text-sm font-semibold">{t("Tidak jadi dibatalkan", "Don't cancel")}</button>
            <button type="button" onClick={() => cancel(false)} className="key key-plain key-danger key-small min-h-11 rounded-xl px-4 text-sm font-semibold">{t("Batalkan, uang dikembalikan", "Cancel, money goes back")}</button>
            <button type="button" onClick={() => cancel(true)} className="key key-plain key-danger key-small min-h-11 rounded-xl px-4 text-sm font-semibold">{t("Batalkan, uang tidak kembali", "Cancel, money stays")}</button>
          </div>
        </Popup>
      )}
    </li>
  );
}

function Form({ code, today, one, two, onDone }: { code: string; today: string; one: number | null; two: number | null; onDone: (text: string | null) => void }) {
  const t = useT(), lang = useLang();
  const [days, setDays] = useState(1);
  const [people, setPeople] = useState(one ? 1 : 2);
  const [from, setFrom] = useState(today);
  const [method, setMethod] = useState<(typeof FORM_METHODS)[number]>("transfer");
  const [ktp, setKtp] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (prev: DayState, form: FormData) => {
    const f = form.get("ktp");
    if (f instanceof File && f.size > 0) form.set("ktp", await shrinkImage(f));
    const r = await bookDayRent(code, prev, form).catch((): DayState => ({ error: t("Tidak terhubung. Coba lagi.", "No connection. Try again.") }));
    if (!r.error) onDone(r.ok ?? null);
    return r;
  }, { error: null } as DayState);
  const [, begin] = useTransition();
  const rate = people === 1 ? one : two;
  const until = new Date(Date.parse(from + "T00:00:00Z") + days * 864e5);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); begin(() => action(form)); }} className="space-y-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200 sm:p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Nama tamu", "Guest's name")} htmlFor="day-name" error={errorFor(state, "name")}><input id="day-name" name="name" maxLength={100} autoComplete="off" className={inputClass} {...invalidProps(state, "name")} /></Field>
        <Field label="WhatsApp" htmlFor="day-whatsapp" error={errorFor(state, "whatsapp")}><input id="day-whatsapp" name="whatsapp" type="tel" inputMode="tel" maxLength={30} autoComplete="off" placeholder="0812…" className={inputClass} {...invalidProps(state, "whatsapp")} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 max-sm:[&_input[type=date]]:px-2">
        <Stepper name="days" label={t("Berapa hari", "How many days")} value={days} max={31} onChange={setDays} icon={<Moon className="h-3 w-3 fill-current" />} unit={t("hari", days === 1 ? "day" : "days")} />
        <Stepper name="people" label={t("Berapa orang", "How many people")} value={people} max={2} onChange={setPeople} icon={<UserRound className="h-3 w-3 fill-current" />} unit={t("orang", people === 1 ? "person" : "people")} />
        <Field label={t("Mulai", "From")} htmlFor="day-start" error={errorFor(state, "start")}><div onChange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) setFrom(v); }}><DateInput id="day-start" name="start" defaultValue={today} required invalid={invalidProps(state, "start")} /></div></Field>
        <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor="day-note"><input id="day-note" name="note" maxLength={120} className={inputClass} /></Field>
      </div>
      <Field label={t("Foto KTP (opsional)", "ID photo (optional)")} htmlFor="day-ktp" error={errorFor(state, "ktp")}>
        <span className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 focus-within:ring-2 focus-within:ring-brand">
          <IdCard className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{ktp ?? t("Ambil atau pilih foto", "Take or choose a photo")}</span>
          <input id="day-ktp" type="file" name="ktp" accept="image/*" className="sr-only" onChange={(e) => setKtp(e.target.files?.[0]?.name ?? null)} />
        </span>
        <span className="mt-1 block text-xs text-stone-600">{t("Hanya pemilik yang bisa membukanya. Dijadwalkan terhapus 3 bulan setelah tamu pergi.", "Only the owner can open it. Scheduled for deletion 3 months after the guest leaves.")}</span>
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-stone-700">{t("Sudah dibayar lewat", "Paid by")}</p>
        <Choice name="method" value={method} onPick={setMethod} options={FORM_METHODS.map((m) => [m, methodName(m, null, t)] as const)} />
      </div>
      {rate ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-emerald-50 px-3 py-2.5 text-emerald-900">
          <span className="text-xs tabular-nums">{t(`${days} hari × ${rupiahText(rate)}, sampai ${shortDate(until.toISOString().slice(0, 10), lang)}`, `${days} day${days === 1 ? "" : "s"} × ${rupiahText(rate)}, until ${shortDate(until.toISOString().slice(0, 10), lang)}`)}</span>
          <strong key={rate * days} className="pop-number font-display text-xl tabular-nums">{rupiahText(rate * days)}</strong>
        </div>
      ) : <p className="rounded-lg bg-gold-100 px-3 py-2 text-sm text-gold-700">{t(`Harga untuk ${people} orang belum diisi di Pengaturan.`, `The price for ${people} ${people === 1 ? "person" : "people"} isn't set in Settings.`)}</p>}
      <FormError state={state} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending || !rate} className="key key-teal key-small min-h-11 flex-1 rounded-lg px-5 text-sm font-semibold sm:flex-none">{pending ? t("Menyimpan…", "Saving…") : t("Simpan, sudah lunas", "Save as paid")}</button>
        <button type="button" onClick={() => onDone(null)} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Batal", "Cancel")}</button>
      </div>
    </form>
  );
}
