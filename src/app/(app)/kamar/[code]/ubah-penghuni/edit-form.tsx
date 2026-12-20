"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { formatWhatsapp, normalizeWhatsapp } from "@/lib/phone";
import { focusField, keepOnError } from "@/lib/submit";
import { Field, FormError, MoneyInput, errorFor, inputClass as input, invalidProps } from "@/components/form-fields";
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

export function EditTenantForm({ code, tenancyId, values }: { code: string; tenancyId: string; values: EditValues }) {
  const [serverState, formAction, pending] = useActionState(
    updateTenant.bind(null, code, tenancyId),
    { error: null } as EditTenantState,
  );
  const [localState, setLocalState] = useState<EditTenantState | null>(null);
  const state = localState ?? serverState;
  useEffect(() => focusField(serverState.field), [serverState]);

  function prepare(data: FormData) {
    setLocalState(null);
    const fail = (error: string, field: string) => {
      setLocalState({ error, field });
      focusField(field);
      return null;
    };
    if (!normalizeWhatsapp(String(data.get("whatsapp") ?? ""))) return fail("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "whatsapp");
    const emergency = String(data.get("emergency_contact_phone") ?? "").trim();
    if (emergency && !normalizeWhatsapp(emergency)) return fail("Nomor kontak darurat tidak valid.", "emergency_contact_phone");
    return data;
  }

  return (
    <form onSubmit={keepOnError(formAction, prepare)} className="space-y-6">
      <Panel title="Penghuni">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap (sesuai KTP)" htmlFor="full_name" error={errorFor(state, "full_name")}>
            <input id="full_name" name="full_name" required defaultValue={values.fullName} className={input} {...invalidProps(state, "full_name")} />
          </Field>
          <Field label="Nomor WhatsApp" htmlFor="whatsapp" error={errorFor(state, "whatsapp")}>
            <input id="whatsapp" name="whatsapp" required inputMode="tel"
              defaultValue={formatWhatsapp(values.whatsapp)} className={input} {...invalidProps(state, "whatsapp")} />
          </Field>
          {values.couple && (
            <Field label="Nama suami (sesuai KTP)" htmlFor="husband_name" error={errorFor(state, "husband_name")}>
              <input id="husband_name" name="husband_name" required defaultValue={values.husbandName} className={input} {...invalidProps(state, "husband_name")} />
            </Field>
          )}
          <Field label="Pekerjaan (opsional)" htmlFor="occupation">
            <input id="occupation" name="occupation" defaultValue={values.occupation} className={input} />
          </Field>
          <Field label="Kontak darurat (opsional)" htmlFor="emergency_contact_name">
            <input id="emergency_contact_name" name="emergency_contact_name" defaultValue={values.emergencyName} className={input} />
          </Field>
          <Field label="Nomor kontak darurat" htmlFor="emergency_contact_phone" error={errorFor(state, "emergency_contact_phone")}>
            <input id="emergency_contact_phone" name="emergency_contact_phone" inputMode="tel"
              defaultValue={values.emergencyPhone ? formatWhatsapp(values.emergencyPhone) : ""} className={input} {...invalidProps(state, "emergency_contact_phone")} />
          </Field>
        </div>
      </Panel>

      <Panel title="Sewa">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sewa per bulan" htmlFor="monthly_rate" error={errorFor(state, "monthly_rate")}>
            <MoneyInput id="monthly_rate" name="monthly_rate" defaultValue={values.monthlyRate} invalid={invalidProps(state, "monthly_rate")} />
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

      <FormError state={state} />

      <button type="submit" disabled={pending}
        className="min-h-12 w-full rounded-full bg-emerald-700 px-6 py-3 text-base font-semibold text-cream shadow-sm hover:bg-emerald-800 disabled:opacity-60 sm:w-auto">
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
