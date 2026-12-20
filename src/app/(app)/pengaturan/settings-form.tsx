"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { focusField, keepOnError } from "@/lib/submit";
import { Field, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { rupiahText } from "@/lib/money-client";
import { saveSettings, type SettingsState } from "./actions";

export type SettingsValues = {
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

  // After a failed save, jump to the field the message is about.
  useEffect(() => focusField(state.field), [state]);

  const canSave = !pending && (changed || Boolean(state.error));
  const status = pending
    ? "Menyimpan…"
    : changed
      ? "Ada perubahan yang belum disimpan."
      : state.error
        ? state.error
        : state.ok
          ? "Pengaturan tersimpan."
          : "Belum ada perubahan.";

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
      <Section title="Sewa bulanan" hint="Harga standar untuk penghuni baru. Penghuni yang sudah tinggal tetap dengan harga yang disepakati saat masuk.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Money name="rate_single" label="Putri (single)" value={values.rateSingle} state={state} />
          <Money name="rate_couple" label="Pasutri" value={values.rateCouple} state={state} />
        </div>
      </Section>

      <Section title="Biaya masuk dan tamu" hint="DP dihitung sebagai bagian sewa bulan pertama dan hangus jika penghuni batal. Deposit dikembalikan saat keluar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Money name="booking_dp_amount" label="DP booking" value={values.bookingDp} state={state} />
          <Money name="security_deposit_amount" label="Deposit" value={values.deposit} state={state} />
          <Money name="guest_fee_per_night" label="Biaya tamu per malam" value={values.guestFee} state={state} />
        </div>
      </Section>

      <Section title="Rekening untuk transfer" hint="Dicantumkan di pesan pengingat dan konfirmasi WhatsApp. Hanya akun pengelola yang bisa melihatnya.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama bank" htmlFor="bank_name" error={errorFor(state, "bank_name")}>
            <input id="bank_name" name="bank_name" defaultValue={values.bankName} placeholder="mis. BCA"
              className={inputClass} {...invalidProps(state, "bank_name")} />
          </Field>
          <Field label="Nomor rekening" htmlFor="bank_account_number" error={errorFor(state, "bank_account_number")}>
            <input id="bank_account_number" name="bank_account_number" inputMode="numeric" autoComplete="off"
              defaultValue={values.bankAccountNumber} className={inputClass} {...invalidProps(state, "bank_account_number")} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Atas nama" htmlFor="bank_account_holder" error={errorFor(state, "bank_account_holder")}>
              <input id="bank_account_holder" name="bank_account_holder" defaultValue={values.bankAccountHolder}
                className={inputClass} {...invalidProps(state, "bank_account_holder")} />
            </Field>
          </div>
        </div>
      </Section>

      <Section title="Email peringatan" hint="Setiap pagi, daftar penghuni yang telat bayar lebih dari 3 hari dikirim ke alamat ini. Email mulai terkirim setelah fitur email selesai dibuat.">
        <Field label="Alamat email (maksimal 5)" htmlFor="alert_emails" error={errorFor(state, "alert_emails")}>
          <textarea id="alert_emails" name="alert_emails" rows={3} defaultValue={values.alertEmails.join("\n")}
            placeholder={"anda@email.com\nayah@email.com"} className={inputClass} {...invalidProps(state, "alert_emails")} />
        </Field>
        <p className="text-xs text-stone-600">Satu alamat per baris, atau pisahkan dengan koma.</p>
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
              className="min-h-11 rounded-full px-4 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              Batalkan
            </button>
          )}
          <button
            type="submit"
            disabled={!canSave}
            className="min-h-11 rounded-full bg-emerald-700 px-5 text-sm font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:bg-stone-300 disabled:text-stone-600 disabled:shadow-none"
          >
            {pending ? "Menyimpan…" : "Simpan perubahan"}
          </button>
        </div>
      </div>
    </form>
  );
}

// Staff see the current values, without disabled inputs that look broken.
function ReadOnly({ values }: { values: SettingsValues }) {
  const bank = [values.bankName, values.bankAccountNumber, values.bankAccountHolder && `a.n. ${values.bankAccountHolder}`]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-5">
      <Section title="Harga">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Item label="Sewa putri (single)" value={rupiahText(values.rateSingle)} />
          <Item label="Sewa pasutri" value={rupiahText(values.rateCouple)} />
          <Item label="DP booking" value={rupiahText(values.bookingDp)} />
          <Item label="Deposit" value={rupiahText(values.deposit)} />
          <Item label="Biaya tamu per malam" value={rupiahText(values.guestFee)} />
        </dl>
      </Section>
      <Section title="Rekening untuk transfer">
        <p className="text-sm text-stone-800">{bank || "Belum diisi pemilik."}</p>
      </Section>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 lg:grid-cols-[minmax(0,15rem)_1fr] lg:gap-8">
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
