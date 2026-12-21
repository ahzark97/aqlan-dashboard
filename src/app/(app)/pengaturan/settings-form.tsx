"use client";

import { useT } from "@/components/lang-provider";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { focusField, keepOnError } from "@/lib/submit";
import { Field, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { rupiahText } from "@/lib/money-client";
import { saveSettings, type SettingsState } from "./actions";

export type SettingsValues = {
  propertyName: string;
  acMonths: number;
  acTechName: string;
  acTechPhone: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  alertEmails: string[];
  rateSingle: number;
  rateCouple: number;
  bookingDp: number;
  deposit: number;
  guestFee: number;
};

const initialState: SettingsState = { ok: false, error: null };

export function SettingsForm({ values, canEdit }: { values: SettingsValues; canEdit: boolean }) {
  if (!canEdit) return <ReadOnly values={values} />;
  return <EditForm values={values} />;
}

function EditForm({ values }: { values: SettingsValues }) {
  const [state, formAction, pending] = useActionState(saveSettings, initialState);
  const [changed, setChanged] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const t = useT();

  // After a failed save, jump to the field the message is about.
  useEffect(() => focusField(state.field), [state]);

  const canSave = !pending && (changed || Boolean(state.error));
  const status = pending
    ? t("Menyimpan…", "Saving…")
    : changed
      ? t("Ada perubahan yang belum disimpan.", "There are unsaved changes.")
      : state.error
        ? state.error
        : state.ok
          ? t("Pengaturan tersimpan.", "Settings saved.")
          : t("Belum ada perubahan.", "No changes yet.");

  return (
    <form
      ref={form}
      onInput={() => setChanged(true)}
      onSubmit={keepOnError(formAction, (data) => {
        setChanged(false);
        return data;
      })}
      className="space-y-5"
    >
      <Section
        title={t("Nama kos", "Kos name")}
        hint={t(
          "Tampil di bawah logo Kozin dan di pesan pengingat WhatsApp.",
          "Shown under the Kozin logo and in WhatsApp reminders.",
        )}
      >
        <Field label={t("Nama kos", "Kos name")} htmlFor="property_name" error={errorFor(state, "property_name")}>
          <input id="property_name" name="property_name" required maxLength={80} defaultValue={values.propertyName}
            className={inputClass} {...invalidProps(state, "property_name")} />
        </Field>
      </Section>

      <Section title={t("Sewa bulanan", "Monthly rent")} hint={t("Harga standar untuk penghuni baru. Penghuni yang sudah tinggal tetap dengan harga yang disepakati saat masuk.", "Standard prices for new tenants. Current tenants keep the price agreed when they moved in.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Money name="rate_single" label={t("Putri (single)", "Single woman")} value={values.rateSingle} state={state} />
          <Money name="rate_couple" label={t("Pasutri", "Married couple")} value={values.rateCouple} state={state} />
        </div>
      </Section>

      <Section title={t("Biaya masuk dan tamu", "Move-in and guest fees")} hint={t("DP dihitung sebagai bagian sewa bulan pertama dan hangus jika penghuni batal. Deposit dikembalikan saat keluar.", "The down payment counts toward the first month's rent and is kept if the tenant cancels. The deposit is returned at move-out.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Money name="booking_dp_amount" label={t("DP booking", "Booking down payment")} value={values.bookingDp} state={state} />
          <Money name="security_deposit_amount" label="Deposit" value={values.deposit} state={state} />
          <Money name="guest_fee_per_night" label={t("Biaya tamu per malam", "Guest fee per night")} value={values.guestFee} state={state} />
        </div>
      </Section>

      <Section title={t("Rekening untuk transfer", "Account for transfers")} hint={t("Dicantumkan di pesan pengingat dan konfirmasi WhatsApp. Hanya akun pengelola yang bisa melihatnya.", "Shown in WhatsApp reminders and confirmations. Only staff accounts can see it.")}>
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
      </Section>

      <Section
        title={t("Servis AC", "AC service")}
        hint={t(
          "Dipakai di Fasilitas: kapan AC perlu diservis, dan tombol WhatsApp ke teknisi.",
          "Used in Facilities: when each AC is due for service, and the WhatsApp button to the technician.",
        )}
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

      <Section title={t("Email peringatan", "Alert emails")} hint={t("Setiap pagi jam 07.00, daftar sewa yang telat lebih dari 3 hari dan bill gedung yang lewat jatuh tempo dikirim ke alamat ini. Tidak ada email kalau tidak ada yang telat.", "Every morning at 07:00, rent more than 3 days late and overdue building bills are sent here. No email when nothing is late.")}>
        <Field label={t("Alamat email (maksimal 5)", "Email addresses (up to 5)")} htmlFor="alert_emails" error={errorFor(state, "alert_emails")}>
          <textarea id="alert_emails" name="alert_emails" rows={3} defaultValue={values.alertEmails.join("\n")}
            placeholder={"anda@email.com\nayah@email.com"} className={inputClass} {...invalidProps(state, "alert_emails")} />
        </Field>
        <p className="text-xs text-stone-600">{t("Satu alamat per baris, atau pisahkan dengan koma.", "One address per line, or separate them with commas.")}</p>
      </Section>

      {/* Save bar: stays in view while scrolling; above the phone's bottom menu. */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 md:bottom-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-lg ring-1 ring-stone-200 backdrop-blur sm:px-4">
          <p
            role={state.error && !changed && !pending ? "alert" : "status"}
            className={
              "min-w-0 flex-1 text-sm " +
              (state.error && !changed && !pending ? "font-medium text-red-700" : state.ok && !changed ? "text-emerald-800" : "text-stone-600")
            }
          >
            {status}
          </p>
          {changed && !pending && (
            <button
              type="button"
              onClick={() => {
                form.current?.reset();
                setChanged(false);
              }}
              className="min-h-11 rounded-lg px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              {t("Batalkan", "Discard")}
            </button>
          )}
          <button
            type="submit"
            disabled={!canSave}
            className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream shadow-sm hover:bg-brand-hover disabled:bg-stone-300 disabled:text-stone-600 disabled:shadow-none"
          >
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan perubahan", "Save changes")}
          </button>
        </div>
      </div>
    </form>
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
          <Item label={t("Sewa putri (single)", "Single woman rent")} value={rupiahText(values.rateSingle)} />
          <Item label={t("Sewa pasutri", "Couple rent")} value={rupiahText(values.rateCouple)} />
          <Item label={t("DP booking", "Booking down payment")} value={rupiahText(values.bookingDp)} />
          <Item label="Deposit" value={rupiahText(values.deposit)} />
          <Item label={t("Biaya tamu per malam", "Guest fee per night")} value={rupiahText(values.guestFee)} />
        </dl>
      </Section>
      <Section title={t("Rekening untuk transfer", "Account for transfers")}>
        <p className="text-sm text-stone-800">{bank || t("Belum diisi pemilik.", "Not filled in by an owner yet.")}</p>
      </Section>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:grid-cols-[minmax(0,15rem)_1fr] lg:gap-8">
      <div>
        <h2 className="text-lg">{title}</h2>
        {hint && <p className="mt-1 text-sm text-stone-600">{hint}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Money({ name, label, value, state }: { name: string; label: string; value: number; state: SettingsState }) {
  return (
    <Field label={label} htmlFor={name} error={errorFor(state, name)}>
      <MoneyInput id={name} name={name} defaultValue={value} invalid={invalidProps(state, name)} />
    </Field>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium text-stone-900 tabular-nums">{value}</dd>
    </div>
  );
}
