"use client";

import { useActionState, type ReactNode } from "react";
import { formatWhatsapp } from "@/lib/phone";
import { updateTenant, type EditTenantState } from "./actions";

export type EditValues = {
  fullName: string;
  whatsapp: string;
  occupation: string;
  emergencyName: string;
  emergencyPhone: string;
  couple: boolean;
  husbandName: string;
  monthlyRate: number;
  introRate: number | null;
  introMonths: number;
  notes: string;
};

const input =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

export function EditTenantForm({ code, tenancyId, values }: { code: string; tenancyId: string; values: EditValues }) {
  const [state, formAction, pending] = useActionState(
    updateTenant.bind(null, code, tenancyId),
    { error: null } as EditTenantState,
  );

  return (
    <form action={formAction} className="space-y-6">
      <Panel title="Penghuni">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap (sesuai KTP)" htmlFor="full_name">
            <input id="full_name" name="full_name" required defaultValue={values.fullName} className={input} />
          </Field>
          <Field label="Nomor WhatsApp" htmlFor="whatsapp">
            <input id="whatsapp" name="whatsapp" required inputMode="tel"
              defaultValue={formatWhatsapp(values.whatsapp)} className={input} />
          </Field>
          {values.couple && (
            <Field label="Nama suami (sesuai KTP)" htmlFor="husband_name">
              <input id="husband_name" name="husband_name" required defaultValue={values.husbandName} className={input} />
            </Field>
          )}
          <Field label="Pekerjaan (opsional)" htmlFor="occupation">
            <input id="occupation" name="occupation" defaultValue={values.occupation} className={input} />
          </Field>
          <Field label="Kontak darurat (opsional)" htmlFor="emergency_contact_name">
            <input id="emergency_contact_name" name="emergency_contact_name" defaultValue={values.emergencyName} className={input} />
          </Field>
          <Field label="Nomor kontak darurat" htmlFor="emergency_contact_phone">
            <input id="emergency_contact_phone" name="emergency_contact_phone" inputMode="tel"
              defaultValue={values.emergencyPhone ? formatWhatsapp(values.emergencyPhone) : ""} className={input} />
          </Field>
        </div>
      </Panel>

      <Panel title="Sewa">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sewa per bulan" htmlFor="monthly_rate">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm text-stone-500">Rp</span>
              <input id="monthly_rate" name="monthly_rate" inputMode="numeric" required
                defaultValue={values.monthlyRate.toLocaleString("id-ID")} className={input + " pl-10"} />
            </div>
          </Field>
        </div>
        <p className="text-sm text-stone-600">
          Harga baru berlaku untuk tagihan berikutnya. Tagihan yang sudah jatuh tempo atau sudah dibayar tidak berubah.
          {values.introRate != null &&
            ` Harga promo Rp${values.introRate.toLocaleString("id-ID")} untuk ${values.introMonths} bulan pertama tetap berlaku.`}
        </p>
        <Field label="Catatan (opsional)" htmlFor="notes">
          <textarea id="notes" name="notes" rows={3} maxLength={500} defaultValue={values.notes} className={input} />
        </Field>
      </Panel>

      <p className="text-sm text-stone-500">
        Tanggal masuk, tipe penghuni dan dokumen tidak bisa diubah di sini, karena menentukan tagihan dan aturan rumah.
      </p>

      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>
      )}

      <button type="submit" disabled={pending}
        className="w-full rounded-full bg-emerald-700 px-6 py-3 text-base font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto">
        {pending ? "Menyimpan…" : "Simpan perubahan"}
      </button>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-stone-700">{label}</label>
      {children}
    </div>
  );
}
