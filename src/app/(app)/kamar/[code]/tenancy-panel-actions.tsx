"use client";

import { Select } from "@/components/select";
import { ArrowLeftRight, CalendarClock, CalendarX2, ChevronDown, DoorOpen, Heart, LogOut, type LucideIcon } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { Popup, popupNo, popupYes } from "@/components/popup";
import { locale, type Lang } from "@/lib/i18n-shared";
import { createContext, startTransition, useActionState, useContext, useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { keepOnError } from "@/lib/submit";
import { parseRupiahClient, rupiahText } from "@/lib/money-client";
import { DateInput, Field, FormError, MoneyInput, inputClass } from "@/components/form-fields";
import { becomeCouple, type PasutriState } from "./pasutri-actions";
import { shrinkImage } from "@/lib/shrink-image";
import { errorFor, invalidProps } from "@/components/form-fields";
import { cancelBooking, checkIn, correctDeposit, forceMoveOut, moveOut, moveRoom, planMoveOut, quoteForceMoveOut, type ActionState, type ForceQuote } from "./tenancy-actions";

type Props = {
  code: string;
  tenancyId: string;
  tenantName: string;
  status: "active" | "booked";
  isOwner: boolean;
  manages: boolean; // the owner, or an admin
  today: string;
  startDate: string;
  // The day they said they will leave.
  plannedEnd: string | null;
  depositPaid: number;
  depositState: "paid" | "unpaid" | "none";
  emptyRooms: string[];
  // Set when a single tenant can become a married couple here (owner, kos takes couples).
  pasutri?: {
    currentRate: number;
    coupleRate: number;
    husbandKtp: "required" | "optional" | "off";
    proof: "required" | "optional" | "off";
  } | null;
};

const primary =
  "key key-teal key-small min-h-11 rounded-lg px-5 py-2.5 text-sm font-semibold";
const danger =
  "key key-red key-small min-h-11 rounded-lg px-5 py-2.5 text-sm font-semibold";
const quiet =
  "key key-plain key-small min-h-11 rounded-lg px-5 py-2.5 text-sm font-semibold";
const initial: ActionState = { error: null };

const longDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

export function TenancyActions(p: Props) {
  const t = useT();
  const booked = p.status === "booked";
  if (!booked && !p.manages) return null;
  return (
    <div className="mt-6 border-t border-stone-200 pt-5">
      <h3 className="mb-3 text-base text-stone-900">{t("Tindakan", "Actions")}</h3>
      {booked ? <CheckIn {...p} /> : <ActionTabs {...p} />}
    </div>
  );
}

// One row of buttons; the chosen one opens its form below, one at a time.
function ActionTabs(p: Props) {
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  const all: { id: string; label: string; Icon: LucideIcon; body: ReactNode }[] = [
    { id: "move", label: t("Pindah kamar", "Move room"), Icon: ArrowLeftRight, body: <MoveRoom {...p} /> },
    ...(p.pasutri ? [{ id: "couple", label: t("Jadi pasutri", "Now a couple"), Icon: Heart, body: <BecomeCouple {...p} /> }] : []),
    { id: "plan", label: t("Rencana keluar", "Plan to leave"), Icon: CalendarClock, body: <PlanMoveOut key={p.plannedEnd} {...p} /> },
    { id: "out", label: t("Keluar", "Move out"), Icon: LogOut, body: <MoveOut {...p} /> },
  ].filter((x) => p.isOwner || x.id === "plan");
  return (
    <Bare.Provider value>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {all.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-expanded={open === id} aria-controls={`act-${id}`} onClick={() => setOpen(open === id ? null : id)}
            className={"key key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-left text-sm font-semibold sm:gap-2 sm:px-4 " + (open === id ? "key-teal key-down" : "key-plain")}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {all.map(({ id, label, body }) => (
        <div key={id} id={`act-${id}`} role="group" aria-label={label} hidden={open !== id} className="mt-3 rounded-xl p-4 ring-1 ring-stone-200">{body}</div>
      ))}
    </Bare.Provider>
  );
}

// True inside ActionTabs: a Section then shows only its contents.
const Bare = createContext(false);

// The dashboard links here for rent that is far too late: open it then.
const openIfLinked = (el: HTMLDetailsElement | null) => {
  if (el && window.location.hash === "#keluar-paksa") el.open = true;
};

// Owner only, in its own red-edged card under the everyday actions: ending a
// stay for not paying, or cancelling a booking.
export function EndEarly(p: Props) {
  const t = useT();
  if (!p.isOwner) return null;
  const booked = p.status === "booked";
  return (
    <details ref={openIfLinked} id="keluar-paksa-section" className="group jump-target scroll-mt-6 rounded-2xl border border-red-200 bg-red-50">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 sm:px-5">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-100 text-red-800">{booked ? <CalendarX2 className="h-5 w-5" /> : <DoorOpen className="h-5 w-5" />}</span>
        <h3 id="keluar-paksa" className="text-base text-red-800">
          {booked ? t("Tidak jadi masuk? Batalkan pesanan", "Not moving in? Cancel the booking") : t("Sewa tidak dibayar? Keluar paksa", "Rent not paid? Forced move-out")}
        </h3>
        <ChevronDown aria-hidden="true" className="ml-auto h-5 w-5 shrink-0 text-red-700 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-5 sm:px-6">
      <p className="mb-3 text-sm text-stone-700">
        {booked
          ? t("Pesanan yang sudah dibatalkan tidak bisa dikembalikan dari aplikasi.", "A cancelled booking can't be brought back in the app.")
          : t("Pakai ini hanya jika penghuni harus keluar karena tidak membayar. Tidak bisa dibatalkan dari aplikasi.", "Only for a tenant who has to leave because they didn't pay. It can't be undone in the app.")}
      </p>
      <Bare.Provider value>{booked ? <CancelBooking {...p} /> : <ForceMoveOut {...p} />}</Bare.Provider>
      </div>
    </details>
  );
}

// Owner only, on the Bills part: fix a deposit that was recorded wrongly.
export function DepositFix(p: Props) {
  if (!p.isOwner || p.depositState === "none") return null;
  return (
    <div className="mt-6 border-t border-stone-200 pt-5">
      <CorrectDeposit {...p} />
    </div>
  );
}

function CheckIn({ code, tenancyId, startDate, today }: Props) {
  const [state, action, pending] = useActionState(checkIn.bind(null, code, tenancyId), initial);
  const t = useT();
  return (
    <form onSubmit={keepOnError(() => action())} className="space-y-2">
      <p className="text-sm text-stone-600">
        {t("Tekan check-in saat penghuni datang dan menerima kunci.", "Press check-in when the tenant arrives and gets the keys.")}
        {startDate > today &&
          t(
            ` Jatuh tempo tetap setiap tanggal ${Number(startDate.slice(8, 10))}, sesuai tanggal masuk yang dipesan.`,
            ` Rent stays due on day ${Number(startDate.slice(8, 10))} of each month, the booked move-in day.`,
          )}
      </p>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? t("Menyimpan…", "Saving…") : t("Check-in sekarang", "Check in now")}
      </button>
      <FormError state={state} />
    </form>
  );
}

// A form whose button first shows a summary to confirm, for steps that can't
// be undone from the app.
function useConfirm(dispatch: (data: FormData) => void) {
  const [held, setHeld] = useState<FormData | null>(null);
  return {
    held,
    hold: (data: FormData) => setHeld(data),
    cancel: () => setHeld(null),
    go: () => {
      if (!held) return;
      const data = held;
      setHeld(null);
      startTransition(() => dispatch(data));
    },
  };
}

export function CancelBooking({ code, tenancyId, tenantName }: Pick<Props, "code" | "tenancyId" | "tenantName">) {
  const [serverState, action, pending] = useActionState(cancelBooking.bind(null, code, tenancyId), initial);
  const [local, setLocal] = useState<string | null>(null);
  const confirm = useConfirm(action);
  const t = useT();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (String(data.get("reason") ?? "").trim().length < 3) return setLocal(t("Tulis alasan pembatalan.", "Write the reason for cancelling."));
    setLocal(null);
    confirm.hold(data);
  }
  const refund = confirm.held?.get("refund_dp") === "on";

  return (
    <Section title={t("Batalkan pesanan", "Cancel booking")}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t("Alasan", "Reason")} htmlFor="reason" error={local}>
          <input id="reason" name="reason" required className={inputClass} />
        </Field>
        <label className="flex min-h-11 items-start gap-3 text-sm text-stone-800">
          <input type="checkbox" name="refund_dp" className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
          <span>
            {t(
              "Kembalikan DP. Biarkan kosong jika penghuni membatalkan sendiri: DP hangus dan dicatat sebagai pemasukan.",
              "Refund the down payment. Leave unticked if the tenant cancelled: the down payment is kept and recorded as income.",
            )}
          </span>
        </label>
        {confirm.held ? (
          <Confirm
            text={t(
              `Batalkan pesanan ${tenantName} di kamar ${code}? DP ${refund ? "dikembalikan" : "hangus dan dicatat sebagai pemasukan"}.`,
              `Cancel ${tenantName}'s booking for room ${code}? The down payment is ${refund ? "refunded" : "kept and recorded as income"}.`,
            )}
            yes={t("Ya, batalkan pesanan", "Yes, cancel booking")}
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending} className={danger}>
            {pending ? t("Menyimpan…", "Saving…") : t("Batalkan pesanan", "Cancel booking")}
          </button>
        )}
        <FormError state={serverState} />
      </form>
    </Section>
  );
}

function MoveRoom({ code, tenancyId, today, emptyRooms }: Props) {
  const [state, action, pending] = useActionState(moveRoom.bind(null, code, tenancyId), initial);
  const t = useT();
  if (!emptyRooms.length) {
    return (
      <Section title={t("Pindah kamar", "Move room")}>
        <p className="text-sm text-stone-600">{t("Tidak ada kamar kosong saat ini.", "There are no empty rooms right now.")}</p>
      </Section>
    );
  }
  return (
    <Section title={t("Pindah kamar", "Move room")}>
      <form onSubmit={keepOnError(action)} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t("Kamar tujuan", "New room")} htmlFor="new_room">
            <Select id="new_room" name="new_room" required className={inputClass} defaultValue="">
              <option value="" disabled>
                {t("Pilih", "Choose")}
              </option>
              {emptyRooms.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label={t("Tanggal pindah", "Move date")} htmlFor="move_date">
            <DateInput id="move_date" name="move_date" required defaultValue={today} />
          </Field>
          <Field label={t("Sewa baru (kosongkan jika sama)", "New rent (leave empty if unchanged)")} htmlFor="new_rate">
            <MoneyInput id="new_rate" name="new_rate" required={false} />
          </Field>
        </div>
        <p className="text-sm text-stone-600">
          {t(
            "Jika bulan ini sudah dibayar di kamar lama, tagihan berikutnya tetap di tanggal jatuh tempo lama. Jika belum, tanggal pindah menjadi jatuh tempo baru. Deposit ikut pindah, dan tagihan kamar lama untuk bulan setelah pindah dibatalkan. Jatuh tempo bisa diubah lagi lewat \"Ubah\".",
            "If this month is already paid in the old room, the next bill keeps the old due day. If not, the move date becomes the new due day. The deposit moves too, and old-room bills for months after the move are cancelled. You can change the due day again with \"Change\".",
          )}
        </p>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? t("Menyimpan…", "Saving…") : t("Pindahkan", "Move")}
        </button>
        <FormError state={state} />
      </form>
    </Section>
  );
}

function PlanMoveOut({ code, tenancyId, today, plannedEnd }: Props) {
  const [state, action, pending] = useActionState(planMoveOut.bind(null, code, tenancyId), initial);
  const t = useT();
  return (
    <Section title={plannedEnd ? t("Ubah rencana keluar", "Change the planned move-out") : t("Rencana keluar dan pesanan berikutnya", "Planned move-out and next booking")}>
      <form onSubmit={keepOnError(action)} className="space-y-3">
        <Field label={t("Penghuni bilang akan keluar tanggal", "The tenant says they'll leave on")} htmlFor="planned_date">
          <DateInput id="planned_date" name="planned_date" required min={today} defaultValue={plannedEnd ?? ""} />
        </Field>
        <p className="text-sm text-stone-600">
          {t(
            "Muncul di Dashboard seminggu sebelumnya. Tagihan sewa sesudah tanggal ini tidak dibuat, dan kamar bisa dipesan untuk penghuni berikutnya.",
            "Shows on the Dashboard a week before. No rent bills are made after this date, and the room can be booked for the next tenant.",
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {plannedEnd && (
            <button
              type="button"
              disabled={pending}
              className={quiet}
              onClick={() => {
                const data = new FormData();
                data.set("clear", "1");
                startTransition(() => action(data));
              }}
            >
              {t("Tidak jadi keluar", "They're staying")}
            </button>
          )}
        </div>
        <FormError state={state} />
      </form>
    </Section>
  );
}

function MoveOut({ code, tenancyId, tenantName, today, depositPaid }: Props) {
  const [serverState, action, pending] = useActionState(moveOut.bind(null, code, tenancyId), initial);
  const [local, setLocal] = useState<{ error: string; field: string } | null>(null);
  const confirm = useConfirm(action);
  const t = useT();
  const lang = useLang();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const returned = parseRupiahClient(data.get("deposit_returned"));
    if (returned == null) return setLocal({ error: t("Isi deposit yang dikembalikan (boleh 0).", "Enter the deposit returned (0 is fine)."), field: "deposit_returned" });
    if (returned > depositPaid) {
      return setLocal({ error: t(`Paling banyak ${rupiahText(depositPaid)} (deposit yang sudah dibayar).`, `At most ${rupiahText(depositPaid)} (the deposit paid).`), field: "deposit_returned" });
    }
    if (returned < depositPaid && !String(data.get("deduction_note") ?? "").trim()) {
      return setLocal({ error: t("Tulis alasan potongan deposit.", "Write why part of the deposit is kept."), field: "deduction_note" });
    }
    setLocal(null);
    confirm.hold(data);
  }

  const held = confirm.held;
  const heldReturned = held ? parseRupiahClient(held.get("deposit_returned")) ?? 0 : 0;
  const heldDate = held ? String(held.get("end_date")) : today;

  return (
    <Section title={t("Keluar", "Move out")}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("Tanggal keluar", "Move-out date")} htmlFor="end_date">
            <DateInput id="end_date" name="end_date" required max={today} defaultValue={today} />
          </Field>
          <Field label={t(`Deposit dikembalikan (dibayar ${rupiahText(depositPaid)})`, `Deposit returned (paid ${rupiahText(depositPaid)})`)} htmlFor="deposit_returned"
            error={local?.field === "deposit_returned" ? local.error : null}>
            <MoneyInput id="deposit_returned" name="deposit_returned" defaultValue={depositPaid} />
          </Field>
        </div>
        <Field label={t("Alasan potongan deposit (wajib jika ada potongan)", "Reason for keeping part of the deposit (required if any is kept)")} htmlFor="deduction_note"
          error={local?.field === "deduction_note" ? local.error : null}>
          <input id="deduction_note" name="deduction_note" className={inputClass} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" name="keys_returned" defaultChecked className="h-5 w-5 accent-emerald-700" />
          {t("Kunci kamar dan kunci lemari sudah dikembalikan", "Room and wardrobe keys have been returned")}
        </label>
        <p className="text-sm text-stone-600">
          {t("Catat pada hari penghuni benar-benar keluar. Kamar langsung menjadi kosong.", "Record this on the day the tenant actually leaves. The room becomes empty right away.")}
        </p>
        {held ? (
          <Confirm
            text={t(
              `${tenantName} keluar dari kamar ${code} pada ${longDate(heldDate, lang)}, deposit dikembalikan ${rupiahText(heldReturned)}${
                heldReturned < depositPaid ? ` (ditahan ${rupiahText(depositPaid - heldReturned)})` : ""
              }. Ini tidak bisa dibatalkan dari aplikasi.`,
              `${tenantName} moves out of room ${code} on ${longDate(heldDate, lang)}, deposit returned ${rupiahText(heldReturned)}${
                heldReturned < depositPaid ? ` (${rupiahText(depositPaid - heldReturned)} kept)` : ""
              }. This can't be undone in the app.`,
            )}
            yes={t("Ya, catat keluar", "Yes, record move-out")}
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending} className={danger}>
            {pending ? t("Menyimpan…", "Saving…") : t("Catat keluar", "Record move-out")}
          </button>
        )}
        <FormError state={serverState} />
      </form>
    </Section>
  );
}

// Owner only: end a stay for not paying. The deposit covers unpaid bills,
// oldest first; anything left over is refunded, anything short stays owed.
// A single tenant marries and her husband moves in: same room, same stay,
// the couple's rent from a chosen date and the couple's documents.
function BecomeCouple({ code, tenancyId, tenantName, today, startDate, pasutri }: Props) {
  const [state, action, pending] = useActionState(becomeCouple.bind(null, code, tenancyId), { error: null } as PasutriState);
  const [preparing, setPreparing] = useState(false);
  const confirm = useConfirm(action);
  const t = useT();
  const lang = useLang();
  if (!pasutri) return null;
  const need = (lv: string) => (lv === "required" ? "" : ` (${t("opsional", "optional")})`);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setPreparing(true);
    try {
      for (const k of ["ktp_husband", "marriage_proof"]) {
        const f = data.get(k);
        if (f instanceof File && f.size > 0) data.set(k, await shrinkImage(f));
      }
    } finally {
      setPreparing(false);
    }
    confirm.hold(data);
  }

  if (state.ok) {
    return <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{state.ok}</p>;
  }
  const held = confirm.held;
  const fileClass = "block w-full text-sm text-stone-700 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-white file:px-4 file:font-semibold file:text-emerald-800 file:ring-1 file:ring-stone-300";
  return (
    <Section title={t("Jadi pasutri (menikah)", "Becomes a married couple")}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-stone-600">
          {t(
            `${tenantName} tetap di kamar ${code}. Suami ikut tinggal, sewa naik ke harga pasutri mulai tanggal di bawah.`,
            `${tenantName} stays in room ${code}. Her husband moves in and the rent goes up to the couple's price from the date below.`,
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("Nama suami", "Husband's name")} htmlFor="husband_name" error={errorFor(state, "husband_name")}>
            <input id="husband_name" name="husband_name" required maxLength={100} autoComplete="off" className={inputClass} {...invalidProps(state, "husband_name")} />
          </Field>
          <Field label={t("Mulai tanggal", "From")} htmlFor="couple_from" error={errorFor(state, "couple_from")}>
            <DateInput id="couple_from" name="couple_from" required min={startDate} defaultValue={today} invalid={invalidProps(state, "couple_from")} />
          </Field>
          <Field label={t("Sewa per bulan (pasutri)", "Monthly rent (couple)")} htmlFor="couple_rate" error={errorFor(state, "couple_rate")}>
            <MoneyInput id="couple_rate" name="couple_rate" defaultValue={pasutri.coupleRate} invalid={invalidProps(state, "couple_rate")} />
          </Field>
          <p className="self-end pb-2 text-sm text-stone-600">
            {t("Sekarang", "Now")} {rupiahText(pasutri.currentRate)}
          </p>
        </div>
        {pasutri.husbandKtp !== "off" && (
          <Field label={t("Foto KTP suami", "Husband's KTP photo") + need(pasutri.husbandKtp)} htmlFor="ktp_husband" error={errorFor(state, "ktp_husband")}>
            <input id="ktp_husband" name="ktp_husband" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
              required={pasutri.husbandKtp === "required"} className={fileClass} />
          </Field>
        )}
        {pasutri.proof !== "off" && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-stone-700">{t("Bukti nikah", "Proof of marriage") + need(pasutri.proof)}</legend>
            <div className="flex flex-wrap gap-4 text-sm text-stone-800">
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="marriage_proof_type" value="marriage_book" defaultChecked className="h-5 w-5 accent-emerald-700" />
                {t("Buku nikah", "Marriage book")}
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="marriage_proof_type" value="kk" className="h-5 w-5 accent-emerald-700" />
                KK
              </label>
            </div>
            <input id="marriage_proof" name="marriage_proof" type="file" aria-label={t("Foto bukti nikah", "Proof of marriage photo")}
              accept="image/jpeg,image/png,image/webp,application/pdf" required={pasutri.proof === "required"} className={fileClass} />
            {errorFor(state, "marriage_proof") && <p className="text-sm font-medium text-red-700">{errorFor(state, "marriage_proof")}</p>}
          </fieldset>
        )}
        {(pasutri.husbandKtp !== "off" || pasutri.proof !== "off") && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
            <input id="couple_docs_checked" type="checkbox" name="couple_docs_checked" className="h-5 w-5 accent-emerald-700" />
            {t("Foto sudah saya cocokkan dengan dokumen aslinya", "I checked the photos against the original documents")}
          </label>
        )}
        <p className="text-xs text-stone-600">
          {t(
            "Tagihan sewa mulai tanggal itu yang belum dibayar ikut berubah. Tagihan lama dan yang sudah dibayar tetap.",
            "Unpaid rent bills from that date change too. Earlier and paid bills stay as they are.",
          )}
        </p>
        {held ? (
          <Confirm
            text={t(
              `${tenantName} dan ${String(held.get("husband_name"))} tercatat pasutri di kamar ${code} mulai ${longDate(String(held.get("couple_from")), lang)}, sewa ${rupiahText(parseRupiahClient(String(held.get("couple_rate"))) ?? 0)} per bulan.`,
              `${tenantName} and ${String(held.get("husband_name"))} are recorded as a married couple in room ${code} from ${longDate(String(held.get("couple_from")), lang)}, rent ${rupiahText(parseRupiahClient(String(held.get("couple_rate"))) ?? 0)} a month.`,
            )}
            yes={t("Ya, simpan", "Yes, save")}
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending || preparing} className={primary}>
            {pending || preparing ? t("Menyimpan…", "Saving…") : t("Simpan sebagai pasutri", "Save as married couple")}
          </button>
        )}
        <FormError state={state} />
      </form>
    </Section>
  );
}

function ForceMoveOut({ code, tenancyId, tenantName, today }: Props) {
  const [serverState, action, pending] = useActionState(forceMoveOut.bind(null, code, tenancyId), initial);
  const [date, setDate] = useState(today);
  const [quote, setQuote] = useState<ForceQuote | null>(null);
  const [loading, startQuote] = useTransition();
  const [reasonError, setReasonError] = useState<string | null>(null);
  const confirm = useConfirm(action);
  const t = useT();
  const lang = useLang();

  useEffect(() => {
    startQuote(async () => setQuote(await quoteForceMoveOut(tenancyId, date)));
  }, [tenancyId, date]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!String(data.get("force_reason") ?? "").trim()) return setReasonError(t("Tulis alasan keluar paksa.", "Write the reason for the forced move-out."));
    setReasonError(null);
    confirm.hold(data);
  }

  const q = quote && !("error" in quote) ? quote : null;
  const row = (label: string, value: string, strong = false) => (
    <div className="flex justify-between gap-3">
      <dt className="text-stone-600">{label}</dt>
      <dd className={"tabular-nums " + (strong ? "font-bold text-stone-900" : "text-stone-800")}>{value}</dd>
    </div>
  );

  return (
    <Section title={t("Keluar paksa (tidak bayar)", "Forced move-out (not paying)")}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t("Tanggal keluar", "Move-out date")} htmlFor="force_end_date">
          <div onChange={(e) => setDate((e.target as HTMLInputElement).value)}>
            <DateInput id="force_end_date" name="force_end_date" required max={today} defaultValue={today} />
          </div>
        </Field>
        <dl aria-live="polite" className="space-y-1 rounded-xl bg-white p-3 text-sm ring-1 ring-stone-200">
          {loading && !q ? (
            <p className="text-stone-500">{t("Menghitung…", "Working it out…")}</p>
          ) : q ? (
            <>
              {row(t("Utang sampai tanggal keluar", "Owed up to the move-out date"), rupiahText(q.debt))}
              {row(t("Deposit dibayar", "Deposit paid"), rupiahText(q.deposit))}
              {row(t("Dipotong dari deposit", "Taken from the deposit"), `−${rupiahText(q.covered)}`)}
              {q.refund > 0 && row(t("Deposit dikembalikan", "Deposit refunded"), rupiahText(q.refund), true)}
              {q.stillOwed > 0 && row(t("Masih utang", "Still owed"), rupiahText(q.stillOwed), true)}
              {q.refund === 0 && q.stillOwed === 0 && row(t("Sisa", "Left"), rupiahText(0), true)}
            </>
          ) : (
            <p className="text-red-700">{quote && "error" in quote ? quote.error : ""}</p>
          )}
        </dl>
        <Field label={t("Alasan", "Reason")} htmlFor="force_reason" error={reasonError}>
          <input id="force_reason" name="force_reason" maxLength={300} className={inputClass} placeholder={t("mis. sewa Desember tidak dibayar setelah 7 hari", "e.g. December rent unpaid after 7 days")} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" name="force_keys_returned" defaultChecked className="h-5 w-5 accent-emerald-700" />
          {t("Kunci kamar dan kunci lemari sudah dikembalikan", "Room and wardrobe keys have been returned")}
        </label>
        <p className="text-sm text-stone-600">
          {t("Catat setelah kamar benar-benar dikosongkan. Aplikasi tidak mengunci kamar atau mengirim pesan sendiri.", "Record this once the room is actually empty. The app doesn't lock the room or send anything itself.")}
        </p>
        {confirm.held ? (
          <Confirm
            text={t(
              `${tenantName} keluar paksa dari kamar ${code} pada ${longDate(String(confirm.held.get("force_end_date")), lang)}.${q ? ` ${rupiahText(q.covered)} dari deposit dipakai untuk utang${q.refund > 0 ? `, ${rupiahText(q.refund)} dikembalikan` : ""}${q.stillOwed > 0 ? `, masih utang ${rupiahText(q.stillOwed)}` : ""}.` : ""} Ini tidak bisa dibatalkan dari aplikasi.`,
              `${tenantName} is moved out of room ${code} on ${longDate(String(confirm.held.get("force_end_date")), lang)}.${q ? ` ${rupiahText(q.covered)} of the deposit covers what's owed${q.refund > 0 ? `, ${rupiahText(q.refund)} refunded` : ""}${q.stillOwed > 0 ? `, ${rupiahText(q.stillOwed)} still owed` : ""}.` : ""} This can't be undone in the app.`,
            )}
            yes={t("Ya, keluar paksa", "Yes, force move-out")}
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending} className={danger}>
            {pending ? t("Menyimpan…", "Saving…") : t("Catat keluar paksa", "Record forced move-out")}
          </button>
        )}
        <FormError state={serverState} />
      </form>
    </Section>
  );
}

// Owner only: fix a deposit that was recorded wrongly.
function CorrectDeposit({ code, tenancyId, tenantName, depositState }: Props) {
  const [state, action, pending] = useActionState(correctDeposit.bind(null, code, tenancyId), initial);
  const [mode, setMode] = useState<"unpaid" | "none" | null>(null);
  const { held, hold, go, cancel } = useConfirm(action);
  const t = useT();
  const choices = [
    ...(depositState === "paid"
      ? [
          {
            v: "unpaid" as const,
            title: t("Belum dibayar", "Not paid yet"),
            d: t(
              "Deposit tercatat lunas padahal belum. Deposit jadi tagihan yang masih harus dibayar.",
              "The deposit was recorded as paid but wasn't. It becomes a bill still to be paid.",
            ),
          },
        ]
      : []),
    {
      v: "none" as const,
      title: t("Tidak ada deposit", "No deposit"),
      d: t(
        "Disepakati tanpa deposit. Tagihan deposit dihapus; saat keluar tidak ada yang dikembalikan.",
        "Agreed without a deposit. The deposit bill is removed; nothing is returned at move-out.",
      ),
    },
  ];
  return (
    <Section title={t("Koreksi deposit", "Correct deposit")}>
      <form onSubmit={keepOnError(hold)} className="space-y-3">
        <fieldset className="space-y-2">
          <legend className="sr-only">{t("Pilih koreksi", "Choose a correction")}</legend>
          {choices.map((c) => (
            <label key={c.v} className={"flex min-h-11 cursor-pointer gap-3 rounded-xl p-3 ring-1 " + (mode === c.v ? "bg-emerald-50 ring-emerald-500" : "bg-white ring-stone-300")}>
              <input type="radio" name="mode" value={c.v} required checked={mode === c.v} onChange={() => setMode(c.v)} className="mt-1 h-4 w-4 accent-emerald-700" />
              <span>
                <span className="block text-sm font-semibold text-stone-900">{c.title}</span>
                <span className="block text-sm text-stone-600">{c.d}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label={t("Alasan (mis. salah input saat data awal)", "Reason (e.g. entered wrongly at setup)")} htmlFor="deposit-reason">
          <input id="deposit-reason" name="reason" required minLength={3} className={inputClass} />
        </Field>
        <FormError state={state} />
        {held ? (
          <Confirm
            text={t(
              `Deposit ${tenantName} ${mode === "none" ? "dihapus (tidak ada deposit)" : "diubah menjadi belum dibayar"}. Pembayaran deposit yang tercatat akan dibatalkan.`,
              `${tenantName}'s deposit ${mode === "none" ? "is removed (no deposit)" : "is changed to not paid"}. The recorded deposit payment will be voided.`,
            )}
            yes={pending ? t("Menyimpan…", "Saving…") : t("Ya, koreksi", "Yes, correct it")}
            onYes={go}
            onNo={cancel}
          />
        ) : (
          <button type="submit" className={primary}>
            {t("Lanjut", "Continue")}
          </button>
        )}
      </form>
    </Section>
  );
}

function Confirm({ text, yes, onYes, onNo }: { text: string; yes: string; onYes: () => void; onNo: () => void }) {
  const t = useT();
  return (
    <Popup title={yes.replace(/^(Ya|Yes), /, "").replace(/^./, (c) => c.toUpperCase()) + "?"} onClose={onNo}>
      <p className="text-sm leading-relaxed text-stone-700">{text}</p>
      <div className="flex flex-wrap justify-end gap-2">
        {/* Focus the safe choice, so an accidental Enter doesn't confirm. */}
        <button type="button" onClick={onNo} className={popupNo} data-safe>{t("Batal", "Cancel")}</button>
        <button type="button" onClick={onYes} className={popupYes}>{yes}</button>
      </div>
    </Popup>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  if (useContext(Bare)) return children;
  return (
    <details className="group rounded-2xl bg-white ring-1 ring-stone-200 open:bg-stone-50">
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-sm font-semibold text-stone-800">
        {title}
        <ChevronDown aria-hidden="true" className="ml-auto h-5 w-5 text-stone-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
