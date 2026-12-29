"use client";

import { Select } from "@/components/select";
import { BellRing, ChevronDown, Moon } from "lucide-react";
import { TermField } from "@/components/term-field";
import { useHouse, useT } from "@/components/lang-provider";
import { perTerm } from "@/lib/rent-term";
import { createContext, useActionState, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { focusField, keepOnError } from "@/lib/submit";
import { Field, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { WaBubble, WaChat } from "@/components/wa-chat";
import { emailKinds } from "@/lib/email-kinds";
import { rupiahText } from "@/lib/money-client";
import { saveSettings, type SettingsState } from "./actions";
import { DayRentSwitch } from "./day-rent-form";

export type SettingsValues = {
  propertyName: string;
  acMonths: number;
  acTechName: string;
  acTechPhone: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  alertEmails: string[];
  alertHour: number;
  // Emails switched off; null = the database can't store it yet, or another tab.
  emailOff: string[] | null;
  recapHour: number | null; // null until 0079 is in the database
  rateSingle: number | null;
  rateCouple: number | null;
  ratePutra: number | null;
  // Who the kos takes (from the kos types): decides which rent prices show.
  occupants: ("putri" | "putra" | "pasutri")[];
  // Kontrakan only: months in one rent period for new tenants.
  rentMonths: number | null;
  renewDays: number | null;
  bookingDp: number | null;
  commission: number | null;
  agentName: string;
  caretakerName: string;
  caretakerPhone: string;
  caretakerPay: number | null;
  caretakerPayDay: number | null;
  deposit: number | null;
  guestFee: number | null;
  dayRates: { one: number | null; two: number | null } | null; // null = not in the database yet
  dayRent: { on: boolean; pro: boolean; one: number | null; two: number | null } | null; // null: a kontrakan, or before 0095
};

const initialState: SettingsState = { ok: false, error: null };

// Which sections this tab shows. The others stay in the form (hidden), so
// saving one tab never blanks the fields of another.
const ShowCtx = createContext<string[] | null>(null);

// Where the page puts the save bar: last, and sticky above the phone menu.
export const SAVE_SLOT = "settings-save-slot";
const noop = () => () => {};

export function SettingsForm({ values, canEdit, extra, show }: { values: SettingsValues; canEdit: boolean; extra?: ReactNode; show?: string[] }) {
  if (!canEdit) return <ReadOnly values={values} />;
  return (
    <ShowCtx.Provider value={show ?? null}>
      <EditForm values={values} extra={extra} />
    </ShowCtx.Provider>
  );
}

function EditForm({ values, extra }: { values: SettingsValues; extra?: ReactNode }) {
  const [state, formAction, pending] = useActionState(saveSettings, initialState);
  const [changed, setChanged] = useState(false);
  const house = useHouse();
  const [term, setTerm] = useState(values.rentMonths ?? 1);
  const form = useRef<HTMLFormElement>(null);
  const t = useT();
  // What the WhatsApp reminder will say, updated as the owner types.
  const [live, setLive] = useState({
    kos: values.propertyName,
    rent: values.rateSingle ?? values.ratePutra ?? values.rateCouple ?? 0,
    bank: values.bankName,
    number: values.bankAccountNumber,
    holder: values.bankAccountHolder,
  });
  function readLive() {
    if (!form.current) return;
    const d = new FormData(form.current);
    const text = (k: string) => String(d.get(k) ?? "").trim();
    setLive({
      kos: text("property_name"),
      rent: Number((text("rate_single") || text("rate_putra") || text("rate_couple")).replace(/\D/g, "")) || 0,
      bank: text("bank_name"),
      number: text("bank_account_number"),
      holder: text("bank_account_holder"),
    });
  }

  // After a failed save, jump to the field the message is about.
  useEffect(() => focusField(state.field), [state]);

  // A field in another tab can stop the form without the browser showing it.
  const [blocked, setBlocked] = useState("");
  function sayWhere(e: SyntheticEvent) {
    const field = e.target as HTMLInputElement;
    if (field.offsetParent) return;
    e.preventDefault();
    const label = field.labels?.[0]?.textContent ?? field.name;
    const part = field.closest("section")?.querySelector("h2")?.textContent;
    setBlocked(t(`Isi dulu ${label}${part ? ` di bagian ${part}` : ""}.`, `First fill in ${label}${part ? ` under ${part}` : ""}.`));
  }

  const canSave = !pending && (changed || Boolean(state.error));
  // The bar only shows up when there is something to save or to say.
  const quiet = !pending && !changed && !state.error && !state.ok;
  const status = pending
    ? t("Menyimpan…", "Saving…")
    : changed
      ? blocked || t("Ada perubahan yang belum disimpan.", "There are unsaved changes.")
      : state.error
        ? state.error
        : state.ok
          ? t("Pengaturan tersimpan.", "Settings saved.")
          : "";

  // The save bar lives in a slot at the very end of the page (after every
  // other card), linked back to this form by id.
  const slot = useSyncExternalStore(noop, () => document.getElementById(SAVE_SLOT), () => null);

  return (
    <form
      id="settings-form"
      ref={form}
      onInput={() => {
        setChanged(true);
        setBlocked("");
        readLive();
      }}
      onInvalidCapture={sayWhere}
      onSubmit={keepOnError(formAction, (data) => {
        setChanged(false);
        return data;
      })}
      className="space-y-5"
    >
      {/* The kos name is edited in the setup guide (Data kos); sent along unchanged. */}
      <input type="hidden" name="property_name" value={values.propertyName} />

      <div className="grid gap-4 lg:grid-cols-2">

      <Section id="s-rent" icon="rent" title={house ? t("Harga sewa", "Rent") : values.dayRent ? t("Sewa bulanan & harian", "Monthly and daily rent") : t("Sewa bulanan", "Monthly rent")} hint={t("Untuk penghuni baru. Penghuni lama tetap di harga saat masuk.", "For new tenants. Current tenants keep their move-in price.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Only the prices this kos uses; the others stay as they are. */}
          {values.occupants.includes("putri") ? (
            <Money name="rate_single" label={house ? t("Sewa", "Rent") + " " + perTerm(term, t) : t("Putri", "Women")} value={values.rateSingle} state={state} />
          ) : null}
          {values.occupants.includes("putra") && (
            <Money name="rate_putra" label={t("Putra", "Men")} value={values.ratePutra ?? values.rateSingle} state={state} />
          )}
          {values.occupants.includes("pasutri") ? (
            <Money name="rate_couple" label={t("Pasutri", "Married couple")} value={values.rateCouple} state={state} />
          ) : null}
          {house && (
            <TermField value={term} onChange={setTerm} />
          )}
          {house && (
            <Field label={t("Ingatkan sebelum habis (hari)", "Remind before it ends (days)")} htmlFor="renew_days">
              <input id="renew_days" name="renew_days" type="number" inputMode="numeric" min={7} max={180} defaultValue={values.renewDays ?? 60} className={inputClass} />
            </Field>
          )}
        </div>
        {values.dayRent && (
          <DayRentSwitch on={values.dayRent.on} pro={values.dayRent.pro} onTouch={() => { setChanged(true); setBlocked(""); }}>
            <div className="grid grid-cols-2 gap-3 *:min-w-0">
              <Money name="day_rate_one" label={t("1 orang/hari", "1 person/day")} value={values.dayRent.one} state={state} />
              <Money name="day_rate_two" label={t("2 orang/hari", "2 people/day")} value={values.dayRent.two} state={state} />
            </div>
          </DayRentSwitch>
        )}
      </Section>

      <Section id="s-fees" icon="fees" title={house ? t("Biaya masuk", "Move-in fees") : t("Biaya masuk dan tamu", "Move-in and guest fees")} hint={t("DP masuk ke sewa bulan pertama, hangus jika batal. Deposit kembali saat keluar.", "The down payment goes toward month one and is kept on cancelling. The deposit is returned at move-out.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Money name="booking_dp_amount" label={t("DP booking", "Booking down payment")} value={values.bookingDp} state={state} />
          <Money name="security_deposit_amount" label="Deposit" value={values.deposit} state={state} />
        </div>
        {!house && (
          <div className="mt-4 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200 sm:p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-stone-900"><Moon className="h-4 w-4 text-gold-600" aria-hidden="true" />{t("Tamu dan kerabat menginap", "Overnight guests and relatives")}</p>
            <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="max-sm:col-span-2"><Money name="guest_fee_per_night" label={t("Di kamar penghuni, /orang/malam", "In the tenant's room, /person/night")} value={values.guestFee} state={state} /></div>
              {values.dayRates && <Money name="relative_day_rate_one" label={t("Kamar lain, 1 orang/hari", "Other room, 1 person/day")} value={values.dayRates.one} state={state} />}
              {values.dayRates && <Money name="relative_day_rate_two" label={t("Kamar lain, 2 orang/hari", "Other room, 2 people/day")} value={values.dayRates.two} state={state} />}
            </div>
            <p className="mt-2 text-xs text-stone-600">{t("Ditagih ke penghuninya. Kosongkan yang tidak dipakai.", "Billed to the tenant. Leave empty what you don't use.")}</p>
          </div>
        )}
      </Section>

      <Section id="s-commission" icon="fees" title={t("Agen dan penjaga kos", "Agent and caretaker")}>
        <fieldset className="space-y-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <legend className="float-left mb-1 w-full text-sm font-semibold text-stone-900">{t("Komisi agen", "Agent commission")}</legend>
          <p className="clear-both text-xs text-stone-600">{t("Muncul di Biaya operasional sebagai belum dibayar saat penghuni baru check in. Tandai lunas setelah kamu bayar. Isi Rp0 untuk mematikan.", "Shows up in Operating costs as unpaid when a new tenant checks in. Mark it paid once you've paid it. Enter Rp0 to turn it off.")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
          <Money name="agent_commission_amount" label={t("Komisi per penghuni", "Commission per tenant")} value={values.commission} state={state} />
          <Field label={t("Penerima", "Paid to")} htmlFor="agent_name" error={errorFor(state, "agent_name")}>
            <input id="agent_name" name="agent_name" maxLength={60} defaultValue={values.agentName} placeholder={t("mis. Rina", "e.g. Rina")} className={inputClass} {...invalidProps(state, "agent_name")} />
          </Field>
          </div>
        </fieldset>
        <fieldset className="space-y-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <legend className="float-left mb-1 w-full text-sm font-semibold text-stone-900">{t("Penjaga kos", "Caretaker")}</legend>
          <p className="clear-both text-xs text-stone-600">{t("Gaji sama dengan tagihan Gaji penjaga di Biaya operasional.", "The pay is the same bill as Caretaker's pay in Operating costs.")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Nama", "Name")} htmlFor="caretaker_name" error={errorFor(state, "caretaker_name")}>
            <input id="caretaker_name" name="caretaker_name" maxLength={80} defaultValue={values.caretakerName} placeholder={t("mis. Pak Budi", "e.g. Pak Budi")} className={inputClass} {...invalidProps(state, "caretaker_name")} />
          </Field>
          <Field label="WhatsApp" htmlFor="caretaker_phone" error={errorFor(state, "caretaker_phone")}>
            <input id="caretaker_phone" name="caretaker_phone" inputMode="tel" autoComplete="off" placeholder="0812 3456 7890"
              defaultValue={values.caretakerPhone} className={inputClass} {...invalidProps(state, "caretaker_phone")} />
          </Field>
          <Field label={t("Gaji per bulan", "Monthly pay")} htmlFor="caretaker_pay" error={errorFor(state, "caretaker_pay")}>
            <MoneyInput id="caretaker_pay" name="caretaker_pay" required={false} defaultValue={values.caretakerPay ?? undefined} invalid={invalidProps(state, "caretaker_pay")} />
          </Field>
          <Field label={t("Dibayar tiap tanggal", "Paid on day")} htmlFor="caretaker_pay_day" error={errorFor(state, "caretaker_pay_day")}>
            <input id="caretaker_pay_day" name="caretaker_pay_day" type="number" inputMode="numeric" min={1} max={31}
              defaultValue={values.caretakerPayDay ?? ""} className={inputClass} {...invalidProps(state, "caretaker_pay_day")} />
          </Field>
          </div>
        </fieldset>
      </Section>

      <Section
        id="s-ac"
        icon="ac"
        title={t("Servis AC", "AC service")}
        hint={t("Untuk jadwal servis dan tombol WhatsApp teknisi di Fasilitas.", "For service dates and the technician WhatsApp button in Facilities.")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Nama teknisi", "Technician's name")} htmlFor="ac_technician_name" error={errorFor(state, "ac_technician_name")}>
            <input id="ac_technician_name" name="ac_technician_name" maxLength={80} defaultValue={values.acTechName}
              className={inputClass} {...invalidProps(state, "ac_technician_name")} />
          </Field>
          <Field label={t("Nomor WhatsApp teknisi", "Technician's WhatsApp")} htmlFor="ac_technician_phone" error={errorFor(state, "ac_technician_phone")}>
            <input id="ac_technician_phone" name="ac_technician_phone" inputMode="tel" autoComplete="off" placeholder="0812 3456 7890"
              defaultValue={values.acTechPhone} className={inputClass} {...invalidProps(state, "ac_technician_phone")} />
          </Field>
          <Field label={t("Servis tiap (bulan)", "Service every (months)")} htmlFor="ac_service_months" error={errorFor(state, "ac_service_months")}>
            <input id="ac_service_months" name="ac_service_months" type="number" inputMode="numeric" min={1} max={24} required
              defaultValue={values.acMonths} className={inputClass} {...invalidProps(state, "ac_service_months")} />
          </Field>
        </div>
      </Section>

      <Section wide id="s-bank" icon="bank" title={t("Rekening untuk transfer", "Account for transfers")} hint={t("Tampil di pesan WhatsApp ke penghuni. Hanya pengelola yang bisa melihatnya.", "Shown in WhatsApp messages to tenants. Only kos managers can see it here.")}>
        <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("Nama bank", "Bank name")} htmlFor="bank_name" error={errorFor(state, "bank_name")}>
            <input id="bank_name" name="bank_name" defaultValue={values.bankName} placeholder={t("mis. BCA", "e.g. BCA")}
              className={inputClass} {...invalidProps(state, "bank_name")} />
          </Field>
          <Field label={t("Nomor rekening", "Account number")} htmlFor="bank_account_number" error={errorFor(state, "bank_account_number")}>
            <input id="bank_account_number" name="bank_account_number" inputMode="numeric" autoComplete="off"
              defaultValue={values.bankAccountNumber} className={inputClass} {...invalidProps(state, "bank_account_number")} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t("Atas nama", "Account holder")} htmlFor="bank_account_holder" error={errorFor(state, "bank_account_holder")}>
              <input id="bank_account_holder" name="bank_account_holder" defaultValue={values.bankAccountHolder}
                className={inputClass} {...invalidProps(state, "bank_account_holder")} />
            </Field>
          </div>
        </div>
        <WhatsAppPreview {...live} />
        </div>
      </Section>


      <Section wide id="s-email" icon="email" title={t("Email untuk Anda", "Emails to you")} hint={t("Paling banyak dua sehari: pagi untuk yang harus diurus, malam untuk yang terjadi hari ini. Tidak ada apa-apa, tidak dikirim.", "At most two a day: the morning for what needs doing, the evening for what happened. Nothing to say, no email.")}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("Kirim ke (maksimal 5, satu per baris)", "Send to (up to 5, one per line)")} htmlFor="alert_emails" error={errorFor(state, "alert_emails")}>
              <textarea id="alert_emails" name="alert_emails" rows={2} defaultValue={values.alertEmails.join("\n")}
                placeholder={"anda@email.com\nayah@email.com"} className={inputClass + " field-sizing-content min-h-16"} {...invalidProps(state, "alert_emails")} />
            </Field>
            <div className="grid grid-cols-2 content-start gap-3">
              {([["alert_hour", t("Email pagi (WIB)", "Morning email (WIB)"), values.alertHour], ["recap_hour", t("Rekap malam (WIB)", "Evening recap (WIB)"), values.recapHour]] as const).map(([name, label, hour]) => hour !== null && (
                <Field key={name} label={label} htmlFor={name}>
                  <Select id={name} name={name} defaultValue={hour} className={inputClass + " tabular-nums"}>
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>{String(h).padStart(2, "0")}.00</option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
          </div>
          {values.emailOff && <EmailSwitches off={values.emailOff} recap={values.recapHour !== null} />}
        </div>
        {extra}
      </Section>

      </div>

      {slot && createPortal(
        <div className={(quiet ? "hidden" : "flex") + " save-bar flex-wrap items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-lg ring-1 ring-stone-200 backdrop-blur sm:px-4"}>
          <p
            role={blocked || (state.error && !changed && !pending) ? "alert" : "status"}
            className={
              "min-w-0 flex-1 text-sm max-sm:basis-full max-sm:px-1 " +
              (blocked || (state.error && !changed && !pending) ? "font-medium text-red-700" : state.ok && !changed ? "text-emerald-800" : "text-stone-600")
            }
          >
            {status}
          </p>
          {changed && !pending && (
            <button
              type="button"
              onClick={() => {
                form.current?.reset();
                setTerm(values.rentMonths ?? 1);
                setChanged(false);
                setBlocked("");
                requestAnimationFrame(readLive);
              }}
              className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold max-sm:flex-1"
            >
              {t("Batalkan", "Discard")}
            </button>
          )}
          {(canSave || pending) && (
            <button
              type="submit"
              form="settings-form"
              disabled={!canSave}
              className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold max-sm:flex-1 max-sm:whitespace-nowrap max-sm:px-3"
            >
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan perubahan", "Save changes")}
            </button>
          )}
        </div>,
        slot,
      )}
    </form>
  );
}

// Which emails Kozin sends. The first two sit inside the daily email; the last
// two go to the owner's own login address.
function EmailSwitches({ off, recap }: { off: string[]; recap: boolean }) {
  const t = useT();
  const rows = emailKinds(t, recap);
  return (
    <details className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 text-sm font-semibold">
        <BellRing className="h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
        <span className="min-w-0 flex-1">{t("Pilih email yang dikirim", "Choose which emails to get")}</span>
        <span className="text-xs font-normal text-stone-600">{t(`${rows.filter(([k]) => !off.includes(k)).length} dari ${rows.length} aktif`, `${rows.filter(([k]) => !off.includes(k)).length} of ${rows.length} on`)}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <fieldset className="px-3 pb-3">
      <legend className="sr-only">{t("Email yang dikirim", "Emails to send")}</legend>
      <input type="hidden" name="email_switches" value="1" />
      {recap && <input type="hidden" name="email_recap" value="1" />}
      <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([key, label, note]) => (
          <label key={key} className="flex min-h-11 items-center gap-3 py-1 text-sm leading-tight text-stone-900">
            <input type="checkbox" name="email_on" value={key} defaultChecked={!off.includes(key)} className="h-5 w-5 shrink-0 accent-emerald-700" />
            <span className="min-w-0">
              {label}
              <span className="block text-xs text-stone-600">{note}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-stone-600">{t("Bukti pembayaran paket dan perubahan kata sandi selalu dikirim.", "Plan payment receipts and password changes are always sent.")}</p>
      </fieldset>
    </details>
  );
}

// Staff see the current values, without disabled inputs that look broken.
function ReadOnly({ values }: { values: SettingsValues }) {
  const t = useT();
  const bank = [values.bankName, values.bankAccountNumber, values.bankAccountHolder && `${t("a.n.", "in the name of")} ${values.bankAccountHolder}`]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-5">
      <Section title={t("Nama kos", "Kos name")}>
        <p className="text-sm text-stone-800">{values.propertyName}</p>
      </Section>
      <Section title={t("Harga", "Prices")}>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {values.occupants.includes("putri") && <Item label={t("Sewa putri", "Women's rent")} value={money(values.rateSingle)} />}
          {values.occupants.includes("putra") && <Item label={t("Sewa putra", "Men's rent")} value={money(values.ratePutra ?? values.rateSingle)} />}
          {values.occupants.includes("pasutri") && <Item label={t("Sewa pasutri", "Couple rent")} value={money(values.rateCouple)} />}
          <Item label={t("DP booking", "Booking down payment")} value={money(values.bookingDp)} />
          <Item label="Deposit" value={money(values.deposit)} />
          <Item label={t("Tamu per orang per malam", "Guest per person per night")} value={money(values.guestFee)} />
          <Item label={t("Komisi agen per penghuni", "Agent commission per tenant")} value={money(values.commission)} />
        </dl>
      </Section>
      <Section title={t("Rekening untuk transfer", "Account for transfers")}>
        <p className="text-sm text-stone-800">{bank || t("Belum diisi pemilik.", "Not filled in by an owner yet.")}</p>
      </Section>
    </div>
  );
}

type IconName = "kos" | "rent" | "fees" | "bank" | "ac" | "email";
const TONE: Record<IconName, string> = {
  kos: "bg-cat-online text-cat-online-ink",
  rent: "bg-cat-power text-cat-power-ink",
  fees: "bg-cat-pay text-cat-pay-ink",
  bank: "bg-cat-net text-cat-net-ink",
  ac: "bg-cat-water text-cat-water-ink",
  email: "bg-cat-other text-cat-other-ink",
};
const PATHS: Record<IconName, ReactNode> = {
  kos: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>,
  rent: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9v.01M18 15v.01" /></>,
  fees: <><path d="M20 12v8H4v-8" /><path d="M2 7h20v5H2z" /><path d="M12 22V7" /><path d="M12 7H8a2 2 0 1 1 0-4c3 0 4 4 4 4Zm0 0h4a2 2 0 1 0 0-4c-3 0-4 4-4 4Z" /></>,
  bank: <><path d="M3 10 12 4l9 6" /><path d="M5 10v8M9 10v8M15 10v8M19 10v8" /><path d="M3 20h18" /></>,
  ac: <><rect x="3" y="5" width="18" height="8" rx="2" /><path d="M7 17c0 1.5-1 2-1 3M12 17v3M17 17c0 1.5 1 2 1 3" /></>,
  email: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
};
function Icon({ name, small }: { name: IconName; small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? "h-3.5 w-3.5" : "h-5 w-5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

// How the bank details read inside a tenant's WhatsApp reminder.
function WhatsAppPreview({ kos, rent, bank, number, holder }: { kos: string; rent: number; bank: string; number: string; holder: string }) {
  const t = useT();
  const house = useHouse();
  const money = rupiahText(rent);
  const transfer =
    bank && number
      ? ` Mohon transfer ke ${bank} ${number}${holder ? ` a.n. ${holder}` : ""} dan kirim bukti transfernya ya.`
      : "";
  return (
    <figure className="mt-2" aria-label={t("Contoh pesan pengingat WhatsApp", "Sample WhatsApp reminder")}>
      <WaChat name="Rina" status={t("Begini penghuni membacanya", "This is what tenants read")}>
        <WaBubble time="07.00">
          Halo Kak Rina, ini pengingat sewa {house ? "rumah" : "kamar"} 2-3 di {kos || "kos"} sebesar {money}, jatuh tempo 5 Jan 2027.
          {transfer} Terima kasih 🙏
        </WaBubble>
      </WaChat>
      {!transfer && (
        <p className="mt-2 text-xs text-stone-600">
          {t("Isi bank dan nomor rekening agar pesan menyebut tujuan transfer.", "Fill in the bank and account number so the message says where to transfer.")}
        </p>
      )}
    </figure>
  );
}

function Section({ id, icon, title, hint, wide, children }: { id?: string; icon?: IconName; title: string; hint?: string; wide?: boolean; children: ReactNode }) {
  const show = useContext(ShowCtx);
  return (
    <section id={id} hidden={Boolean(show && id && !show.includes(id))} className={"slab scroll-mt-6 space-y-4 rounded-2xl bg-white p-5" + (wide ? " lg:col-span-2" : "")}>
      <div>
        <div className="flex items-center gap-2.5">
          {icon && (
            <span className={"inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + TONE[icon]}>
              <Icon name={icon} small />
            </span>
          )}
          <h2 className="text-lg">{title}</h2>
        </div>
        {hint && <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{hint}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Money({ name, label, value, state }: { name: string; label: string; value: number | null; state: SettingsState }) {
  return (
    <Field label={label} htmlFor={name} error={errorFor(state, name)}>
      <MoneyInput id={name} name={name} required={value != null && name.startsWith("rate_")} defaultValue={value} placeholder="0" invalid={invalidProps(state, name)} />
    </Field>
  );
}

const money = (v: number | null) => (v == null ? "–" : rupiahText(v));

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium text-stone-900 tabular-nums">{value}</dd>
    </div>
  );
}
