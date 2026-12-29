"use client";

import { useActionState, useState } from "react";
import { IdCard } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import type { DocLevel, DocRules } from "@/lib/doc-rules";
import { saveDocRules, type DocRulesState } from "./actions";
import { keepOnError } from "@/lib/submit";

// One row per document; a column per tenant type. "—" = doesn't apply.
const ROWS: { key: string; label: [string, string]; single: boolean }[] = [
  { key: "ktp_tenant", label: ["KTP penghuni / istri", "Tenant's / wife's KTP"], single: true },
  { key: "ktp_husband", label: ["KTP suami", "Husband's KTP"], single: false },
  { key: "marriage_proof", label: ["Buku nikah atau KK", "Marriage book or KK"], single: false },
  { key: "other", label: ["Dokumen lain", "Other document"], single: true },
];

const LEVEL_STYLE: Record<DocLevel, string> = {
  required: "bg-emerald-100 text-emerald-800 ring-2 ring-inset ring-emerald-600",
  optional: "bg-gold-500 text-on-gold",
  off: "bg-stone-100 text-stone-500 ring-1 ring-stone-200",
};

// Owner only: which documents the tenant form asks for. Shown in Pengaturan.
export function DocRulesForm({ rules, couplesAllowed, house = false }: { rules: DocRules; couplesAllowed: boolean; house?: boolean }) {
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
  const otherUsed = levels["single.other"] !== "off" || (!house && levels["married_couple.other"] !== "off");
  // A kontrakan has one kind of tenant, so one column with every document.
  const shown = house ? ["single.ktp_tenant", "married_couple.ktp_husband", "married_couple.marriage_proof", "single.other"] : Object.keys(levels);
  const noneRequired = shown.every((k) => levels[k] !== "required");
  const short: Record<DocLevel, string> = { required: t("Wajib", "Must"), optional: t("Boleh", "Maybe"), off: t("Tidak", "No") };

  const NEXT: Record<DocLevel, DocLevel> = { required: "optional", optional: "off", off: "required" };
  // One chip per cell; tapping it moves to the next level.
  const pill = (name: string, label: string) => {
    const lv = levels[name];
    return (
      <>
        <input type="hidden" name={name} value={lv} />
        <button
          type="button"
          onClick={() => setLevels((s) => ({ ...s, [name]: NEXT[s[name]] }))}
          aria-label={t(`${label}: ${short[lv]}. Ketuk untuk ganti.`, `${label}: ${short[lv]}. Tap to change.`)}
          className={"inline-flex min-h-10 min-w-20 items-center justify-center rounded-full px-3 text-xs font-bold transition-colors " + LEVEL_STYLE[lv]}
        >
          {short[lv]}
        </button>
      </>
    );
  };

  return (
    <section id="dokumen" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-online text-cat-online-ink">
          <IdCard className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg">{t("Dokumen penghuni", "Tenant documents")}</h2>
          <p className="text-xs text-stone-600">{t("Ketuk untuk ganti: Wajib, Boleh (opsional), Tidak.", "Tap to change: Must, Maybe (optional), No.")}</p>
        </div>
      </div>
      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        <div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-stone-500">
                <th className="py-1 pr-2 font-medium">{t("Dokumen", "Document")}</th>
                <th className="py-1 pr-2 font-medium">{house ? t("Penyewa", "Tenant") : t("Single", "Single")}</th>
                {couplesAllowed && <th className="py-1 font-medium">{t("Pasutri", "Couple")}</th>}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => {
                const label = r.key === "other" && rules.otherLabel ? rules.otherLabel : house && r.key === "ktp_tenant" ? t("KTP penyewa", "Tenant's KTP") : house && r.key === "marriage_proof" ? t("Buku nikah", "Marriage book") : t(r.label[0], r.label[1]);
                return (
                  <tr key={r.key} className="border-t border-stone-100">
                    <td className="py-1.5 pr-2 text-stone-800">{label}</td>
                    <td className="py-1.5 pr-2">
                      {r.single ? pill(`single.${r.key}`, house ? label : `${label} · single`) : house ? pill(`married_couple.${r.key}`, label) : <span className="text-stone-400">—</span>}
                    </td>
                    {couplesAllowed && <td className="py-1.5">{pill(`married_couple.${r.key}`, `${label} · pasutri`)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!couplesAllowed &&
          (house ? ["ktp_tenant", "other"] : ["ktp_tenant", "ktp_husband", "marriage_proof", "other"]).map((k) => (
            <input key={k} type="hidden" name={`married_couple.${k}`} value={levels[`married_couple.${k}`]} />
          ))}
        {otherUsed ? (
          <input name="other_doc_label" defaultValue={rules.otherLabel ?? ""} maxLength={40} aria-label={t("Nama dokumen lain", "Other document's name")}
            placeholder={t("Nama dokumen lain, mis. Surat keterangan kerja", "Other document's name, e.g. Employment letter")} className={inputClass} />
        ) : (
          <input type="hidden" name="other_doc_label" value={rules.otherLabel ?? ""} />
        )}
        {noneRequired && (
          <p className="rounded-xl bg-gold-50 px-3 py-2 text-sm text-stone-800 ring-1 ring-gold-200">
            {t("Tidak ada dokumen wajib. Penghuni bisa disimpan tanpa identitas.", "Nothing is required. Tenants can be saved without any ID.")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
            {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
