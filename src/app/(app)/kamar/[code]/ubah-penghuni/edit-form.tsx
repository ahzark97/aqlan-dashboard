"use client";

import type { Term } from "@/lib/house";
import { perTerm } from "@/lib/rent-term";
import { useIsOwner, useT } from "@/components/lang-provider";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { formatWhatsapp, normalizeWhatsapp } from "@/lib/phone";
import { focusField, keepOnError } from "@/lib/submit";
import {
  Field,
  FormError,
  MoneyInput,
  errorFor,
  inputClass as input,
  invalidProps,
} from "@/components/form-fields";
import { VehicleFields } from "@/components/vehicle-fields";
import type { Parking, Vehicle } from "@/lib/vehicles";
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
  term: Term | null; // kontrakan only
};

export function EditTenantForm({
  code,
  tenancyId,
  values,
  parking,
  vehicles,
}: {
  code: string;
  tenancyId: string;
  values: EditValues;
  parking: Parking | null;
  vehicles: Vehicle[];
}) {
  const [serverState, formAction, pending] = useActionState(
    updateTenant.bind(null, code, tenancyId),
    { error: null } as EditTenantState,
  );
  const [localState, setLocalState] = useState<EditTenantState | null>(null);
  const state = localState ?? serverState;
  useEffect(() => focusField(serverState.field), [serverState]);
  const t = useT();
  const owner = useIsOwner();

  function prepare(data: FormData) {
    setLocalState(null);
    const fail = (error: string, field: string) => {
      setLocalState({ error, field });
      focusField(field);
      return null;
    };
    if (!normalizeWhatsapp(String(data.get("whatsapp") ?? "")))
      return fail(
        "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.",
        "whatsapp",
      );
    const emergency = String(data.get("emergency_contact_phone") ?? "").trim();
    if (emergency && !normalizeWhatsapp(emergency))
      return fail(
        "Nomor kontak darurat tidak valid.",
        "emergency_contact_phone",
      );
    return data;
  }

  return (
    <form onSubmit={keepOnError(formAction, prepare)} className="space-y-6">
      <Panel title={t("Penghuni", "Tenant")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("Nama lengkap (sesuai KTP)", "Full name (as on KTP)")}
            htmlFor="full_name"
            error={errorFor(state, "full_name")}
          >
            <input
              id="full_name"
              name="full_name"
              required
              defaultValue={values.fullName}
              className={input}
              {...invalidProps(state, "full_name")}
            />
          </Field>
          <Field
            label={t("Nomor WhatsApp", "WhatsApp number")}
            htmlFor="whatsapp"
            error={errorFor(state, "whatsapp")}
          >
            <input
              id="whatsapp"
              name="whatsapp"
              required
              inputMode="tel"
              defaultValue={formatWhatsapp(values.whatsapp)}
              className={input}
              {...invalidProps(state, "whatsapp")}
            />
          </Field>
          {values.couple && (
            <Field
              label={t("Nama suami (sesuai KTP)", "Husband's name (as on KTP)")}
              htmlFor="husband_name"
              error={errorFor(state, "husband_name")}
            >
              <input
                id="husband_name"
                name="husband_name"
                required
                defaultValue={values.husbandName}
                className={input}
                {...invalidProps(state, "husband_name")}
              />
            </Field>
          )}
          <Field
            label={t("Pekerjaan (opsional)", "Occupation (optional)")}
            htmlFor="occupation"
            wide={!values.couple}
          >
            <input
              id="occupation"
              name="occupation"
              defaultValue={values.occupation}
              className={input}
            />
          </Field>
          <Field
            label={t(
              "Kontak darurat (opsional)",
              "Emergency contact (optional)",
            )}
            htmlFor="emergency_contact_name"
          >
            <input
              id="emergency_contact_name"
              name="emergency_contact_name"
              defaultValue={values.emergencyName}
              className={input}
            />
          </Field>
          <Field
            label={t("Nomor kontak darurat", "Emergency contact number")}
            htmlFor="emergency_contact_phone"
            error={errorFor(state, "emergency_contact_phone")}
          >
            <input
              id="emergency_contact_phone"
              name="emergency_contact_phone"
              inputMode="tel"
              defaultValue={
                values.emergencyPhone
                  ? formatWhatsapp(values.emergencyPhone)
                  : ""
              }
              className={input}
              {...invalidProps(state, "emergency_contact_phone")}
            />
          </Field>
        </div>
        {parking && <VehicleFields parking={parking} saved={vehicles} />}
      </Panel>

      <Panel title={owner ? t("Sewa", "Rent") : t("Catatan", "Notes")}>
        {owner && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t("Sewa", "Rent") + " " + perTerm(values.term?.months ?? 1, t)}
                htmlFor="monthly_rate"
                error={errorFor(state, "monthly_rate")}
              >
                <MoneyInput
                  id="monthly_rate"
                  name="monthly_rate"
                  defaultValue={values.monthlyRate}
                  invalid={invalidProps(state, "monthly_rate")}
                />
              </Field>
              {values.term && (
                <Field label={t("Jumlah orang yang tinggal (opsional)", "People living there (optional)")} htmlFor="household" error={errorFor(state, "household")}>
                  <input id="household" name="household" type="number" inputMode="numeric" min={1} max={30} defaultValue={values.term.household ?? ""} className={input} {...invalidProps(state, "household")} />
                </Field>
              )}
            </div>
            <p className="text-sm text-stone-600">
              {t(
                "Harga baru berlaku untuk tagihan berikutnya. Tagihan yang sudah jatuh tempo atau sudah dibayar tidak berubah.",
                "A new rent applies from the next bill. Bills already due or paid don't change.",
              )}
              {values.introRate != null &&
                t(
                  ` Harga promo Rp${values.introRate.toLocaleString("id-ID")} untuk ${values.introMonths} bulan pertama tetap berlaku.`,
                  ` The promo rate of Rp${values.introRate.toLocaleString("id-ID")} for the first ${values.introMonths} months still applies.`,
                )}
            </p>
          </>
        )}
        <Field
          label={t("Catatan (opsional)", "Notes (optional)")}
          htmlFor="notes"
        >
          <textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={500}
            defaultValue={values.notes}
            className={input}
          />
        </Field>
      </Panel>

      <p className="text-sm text-stone-500">
        {t(
          "Tanggal masuk, tipe penghuni dan dokumen tidak bisa diubah di sini, karena menentukan tagihan dan aturan rumah.",
          "Move-in date, tenant type and documents can't be changed here, because they decide the bills and the house rules.",
        )}
      </p>

      <FormError state={state} />

      <button
        type="submit"
        disabled={pending}
        className="key key-teal min-h-12 w-full rounded-lg px-6 py-3 text-base font-semibold sm:w-auto"
      >
        {pending
          ? t("Menyimpan…", "Saving…")
          : t("Simpan perubahan", "Save changes")}
      </button>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}
