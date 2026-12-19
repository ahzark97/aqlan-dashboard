"use client";

import { useActionState } from "react";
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

const inputClass =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 disabled:bg-stone-100";

export function SettingsForm({ values, canEdit }: { values: SettingsValues; canEdit: boolean }) {
  const [state, formAction, pending] = useActionState(saveSettings, initialState);

  return (
    <form action={formAction} className="space-y-6">
      <fieldset disabled={!canEdit || pending} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <legend className="px-1 font-display text-lg font-semibold text-stone-900">Harga</legend>
        <p className="text-xs text-stone-500">
          Harga standar untuk penghuni baru. Penghuni lama tetap dengan harga yang disepakati saat masuk.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField name="rate_single" label="Sewa single / bulan" value={values.rateSingle} />
          <MoneyField name="rate_couple" label="Sewa pasutri / bulan" value={values.rateCouple} />
          <MoneyField name="booking_dp_amount" label="DP booking" value={values.bookingDp} />
          <MoneyField name="security_deposit_amount" label="Deposit (dikembalikan saat keluar)" value={values.deposit} />
          <MoneyField name="guest_fee_per_night" label="Biaya tamu / malam" value={values.guestFee} />
        </div>
      </fieldset>

      <fieldset disabled={!canEdit || pending} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <legend className="px-1 font-display text-lg font-semibold text-stone-900">Rekening untuk transfer sewa</legend>
        <p className="text-xs text-stone-500">
          Muncul di pesan pengingat dan konfirmasi WhatsApp. Hanya bisa dilihat oleh akun pengelola.
        </p>
        <Field label="Nama bank" htmlFor="bank_name">
          <input id="bank_name" name="bank_name" defaultValue={values.bankName} placeholder="mis. BCA" className={inputClass} />
        </Field>
        <Field label="Nomor rekening" htmlFor="bank_account_number">
          <input
            id="bank_account_number"
            name="bank_account_number"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={values.bankAccountNumber}
            className={inputClass}
          />
        </Field>
        <Field label="Atas nama" htmlFor="bank_account_holder">
          <input
            id="bank_account_holder"
            name="bank_account_holder"
            defaultValue={values.bankAccountHolder}
            className={inputClass}
          />
        </Field>
      </fieldset>

      <fieldset disabled={!canEdit || pending} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <legend className="px-1 font-display text-lg font-semibold text-stone-900">Email peringatan harian</legend>
        <p className="text-xs text-stone-500">
          Setiap pagi, daftar penghuni yang telat bayar lebih dari 3 hari dikirim ke alamat ini.
          Pisahkan dengan koma. Fitur email aktif di tahap 9.
        </p>
        <Field label="Alamat email" htmlFor="alert_emails">
          <textarea
            id="alert_emails"
            name="alert_emails"
            rows={2}
            defaultValue={values.alertEmails.join(", ")}
            placeholder="anda@email.com, ayah@email.com"
            className={inputClass}
          />
        </Field>
      </fieldset>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.ok && !pending && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Pengaturan tersimpan.
        </p>
      )}

      {canEdit && (
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-emerald-700 px-5 py-2.5 text-base font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
      )}
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function MoneyField({ name, label, value }: { name: string; label: string; value: number }) {
  return (
    <Field label={label} htmlFor={name}>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-stone-500">
          Rp
        </span>
        <input
          id={name}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          required
          defaultValue={value.toLocaleString("id-ID")}
          className={inputClass + " pl-10"}
        />
      </div>
    </Field>
  );
}
