"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import type { DocLevel, DocRules } from "@/lib/doc-rules";
import { saveDocRules, type DocRulesState } from "./actions";

type Row = { name: string; label: [string, string]; value: DocLevel };

// Owner only: which documents the tenant form asks for. Shown in Pengaturan.
export function DocRulesForm({ rules, couplesAllowed }: { rules: DocRules; couplesAllowed: boolean }) {
  const [state, action, pending] = useActionState(saveDocRules, { ok: null, error: null } as DocRulesState);
  const t = useT();
  const [levels, setLevels] = useState<Record<string, DocLevel>>({
    "single.ktp_tenant": rules.single.ktp_tenant,
    "single.other": rules.single.other,
    "married_couple.ktp_tenant": rules.couple.ktp_tenant,
    "married_couple.ktp_husband": rules.couple.ktp_husband,
    "married_couple.marriage_proof": rules.couple.marriage_proof,
    "married_couple.other": rules.couple.other,
  });
  const otherUsed = levels["single.other"] !== "off" || levels["married_couple.other"] !== "off";
  const noneRequired = Object.values(levels).every((l) => l !== "required");

  const single: Row[] = [
    { name: "single.ktp_tenant", label: ["KTP penghuni", "Tenant's KTP"], value: levels["single.ktp_tenant"] },
    { name: "single.other", label: ["Dokumen lain", "Other document"], value: levels["single.other"] },
  ];
  const couple: Row[] = [
    { name: "married_couple.ktp_tenant", label: ["KTP istri", "Wife's KTP"], value: levels["married_couple.ktp_tenant"] },
    { name: "married_couple.ktp_husband", label: ["KTP suami", "Husband's KTP"], value: levels["married_couple.ktp_husband"] },
    { name: "married_couple.marriage_proof", label: ["Buku nikah atau KK", "Marriage book or KK"], value: levels["married_couple.marriage_proof"] },
    { name: "married_couple.other", label: ["Dokumen lain", "Other document"], value: levels["married_couple.other"] },
  ];

  const groups: [string, Row[]][] = [[t("Penghuni single", "Single tenants"), single]];
  if (couplesAllowed) groups.push([t("Pasutri", "Married couples"), couple]);

  return (
    <section id="dokumen" className="scroll-mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <div>
        <h2 className="text-base">{t("Dokumen penghuni", "Tenant documents")}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
          {t(
            "Pilih dokumen yang wajib, opsional, atau tidak diminta saat menambah penghuni. Penghuni tidak bisa disimpan tanpa dokumen wajib.",
            "Choose which documents are required, optional or not asked for when adding a tenant. A tenant can't be saved without the required ones.",
          )}
        </p>
      </div>
      <form action={action} className="space-y-4">
        <div className={"grid gap-4" + (couplesAllowed ? " md:grid-cols-2" : "")}>
          {groups.map(([title, rows]) => (
            <fieldset key={title} className="space-y-2">
              <legend className="mb-1 text-sm font-medium text-stone-700">{title}</legend>
              {rows.map((r) => (
                <div key={r.name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 ring-1 ring-stone-200">
                  <span className="text-sm text-stone-800">
                    {r.name.endsWith(".other") && otherUsed ? (rules.otherLabel ?? t(r.label[0], r.label[1])) : t(r.label[0], r.label[1])}
                  </span>
                  <div className="flex gap-1" role="radiogroup" aria-label={t(r.label[0], r.label[1])}>
                    {(["required", "optional", "off"] as const).map((lv) => (
                      <label
                        key={lv}
                        className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium text-stone-600 ring-1 ring-stone-200 has-checked:bg-brand has-checked:text-cream has-checked:ring-brand"
                      >
                        <input
                          type="radio"
                          name={r.name}
                          value={lv}
                          checked={r.value === lv}
                          onChange={() => setLevels((s) => ({ ...s, [r.name]: lv }))}
                          className="sr-only"
                        />
                        {lv === "required" ? t("Wajib", "Required") : lv === "optional" ? t("Opsional", "Optional") : t("Tidak", "No")}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          ))}
        </div>
        {!couplesAllowed && (
          <>
            {couple.map((r) => (
              <input key={r.name} type="hidden" name={r.name} value={r.value} />
            ))}
          </>
        )}
        {otherUsed && (
          <label className="block space-y-1">
            <span className="text-sm font-medium text-stone-700">{t("Nama dokumen lain", "Other document's name")}</span>
            <input
              name="other_doc_label"
              defaultValue={rules.otherLabel ?? ""}
              maxLength={40}
              placeholder={t("Contoh: Surat keterangan kerja", "Example: Employment letter")}
              className={inputClass}
            />
          </label>
        )}
        {!otherUsed && <input type="hidden" name="other_doc_label" value={rules.otherLabel ?? ""} />}
        {noneRequired && (
          <p className="rounded-xl bg-gold-50 px-3 py-2 text-sm text-stone-800 ring-1 ring-gold-200">
            {t(
              "Tidak ada dokumen wajib. Penghuni bisa disimpan tanpa identitas apa pun.",
              "No document is required. Tenants can be saved without any ID.",
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60"
          >
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan aturan dokumen", "Save document rules")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
