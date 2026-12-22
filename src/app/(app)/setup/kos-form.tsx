"use client";

import { useActionState, useEffect, useState } from "react";
import { useT } from "@/components/lang-provider";
import { Field, FormError, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { focusField, keepOnError } from "@/lib/submit";
import { saveKosDetails, type KosState } from "./actions";

type KosType = "putri" | "putra" | "campur" | "pasutri";

export function KosForm({ defaults }: { defaults: { name: string; address: string; type: KosType | null } }) {
  const t = useT();
  const [serverState, formAction, pending] = useActionState(saveKosDetails, { error: null } as KosState);
  const [localState, setLocalState] = useState<KosState | null>(null);
  const state = localState ?? serverState;
  const [type, setType] = useState<KosType | null>(defaults.type);

  useEffect(() => focusField(serverState.field), [serverState]);

  function check(data: FormData) {
    setLocalState(null);
    const fail = (error: string, field: string) => {
      setLocalState({ error, field });
      focusField(field);
      return null;
    };
    if (String(data.get("property_name") ?? "").trim().length < 2) return fail(t("Isi nama kos.", "Enter the kos name."), "property_name");
    if (String(data.get("property_address") ?? "").trim().length < 5) return fail(t("Isi alamat kos.", "Enter the kos address."), "property_address");
    if (!data.get("kos_type")) return fail(t("Pilih jenis kos.", "Choose the kos type."), "kos_type");
    return data;
  }

  const types: [KosType, string, string][] = [
    ["putri", t("Putri", "Women only"), t("Khusus penghuni perempuan.", "Female tenants only.")],
    ["putra", t("Putra", "Men only"), t("Khusus penghuni laki-laki.", "Male tenants only.")],
    ["campur", t("Campur", "Mixed"), t("Perempuan dan laki-laki, tidak untuk pasutri.", "Women and men, not for married couples.")],
    [
      "pasutri",
      t("Pasutri", "Married couples"),
      t("Menerima pasangan suami istri. Wajib buku nikah dan KTP suami.", "Takes married couples. Marriage book and husband's KTP required."),
    ],
  ];

  return (
    <form onSubmit={keepOnError(formAction, check)} noValidate className="space-y-6">
      <Field label={t("Nama kos", "Kos name")} htmlFor="property_name" error={errorFor(state, "property_name")}>
        <input id="property_name" name="property_name" defaultValue={defaults.name} maxLength={80} autoComplete="organization"
          placeholder={t("Contoh: Kost Melati Kemayoran", "e.g. Kost Melati Kemayoran")} className={inputClass} {...invalidProps(state, "property_name")} />
      </Field>

      <Field label={t("Alamat", "Address")} htmlFor="property_address" error={errorFor(state, "property_address")}>
        <textarea id="property_address" name="property_address" defaultValue={defaults.address} maxLength={300} rows={3} autoComplete="street-address"
          placeholder={t("Jalan, nomor, RT/RW, kelurahan, kota", "Street, number, RT/RW, district, city")} className={inputClass} {...invalidProps(state, "property_address")} />
      </Field>

      <fieldset aria-describedby={errorFor(state, "kos_type") ? "kos_type-error" : undefined}>
        <legend className="text-sm font-medium text-stone-700">{t("Jenis kos", "Kos type")}</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
          {types.map(([value, label, hint], i) => (
            <label key={value}
              className="flex min-h-11 cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-stone-200 has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
              <input id={i === 0 ? "kos_type" : undefined} type="radio" name="kos_type" value={value} checked={type === value} onChange={() => setType(value)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
              <span>
                <span className="block text-sm font-medium text-stone-900">{label}</span>
                <span className="block text-xs text-stone-600">{hint}</span>
              </span>
            </label>
          ))}
        </div>
        {errorFor(state, "kos_type") && (
          <p id="kos_type-error" className="mt-1.5 text-sm font-medium text-red-700">{errorFor(state, "kos_type")}</p>
        )}
        {type === "pasutri" && (
          <p className="mt-3 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-100">
            {t(
              "Aturan pasutri aktif: saat menambah penghuni pasutri, Kozin meminta foto buku nikah dan KTP suami sebelum bisa disimpan.",
              "Couple rule on: when you add a married couple, Kozin asks for the marriage book and the husband's KTP before it can be saved.",
            )}
          </p>
        )}
      </fieldset>

      <FormError state={state} />
      <button type="submit" disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-6 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60 sm:w-auto">
        {pending ? t("Menyimpan…", "Saving…") : t("Simpan dan lanjut", "Save and continue")}
      </button>
    </form>
  );
}
