// Which tenant documents the owner asks for, per tenant type
// (table document_requirements, migration 0027). The database enforces the
// "required" ones at move-in; the app uses the same rules for its forms.
import type { SupabaseClient } from "@supabase/supabase-js";

export type DocLevel = "required" | "optional" | "off";
export type DocKey = "ktp_tenant" | "ktp_husband" | "marriage_proof" | "other";
export type DocRules = {
  single: { ktp_tenant: DocLevel; other: DocLevel };
  couple: { ktp_tenant: DocLevel; ktp_husband: DocLevel; marriage_proof: DocLevel; other: DocLevel };
  otherLabel: string | null;
};

// Today's behaviour, used when a row is missing.
export const DEFAULT_DOC_RULES: DocRules = {
  single: { ktp_tenant: "required", other: "off" },
  couple: { ktp_tenant: "required", ktp_husband: "required", marriage_proof: "required", other: "off" },
  otherLabel: null,
};

export const DOC_LEVELS: DocLevel[] = ["required", "optional", "off"];

export async function loadDocRules(supabase: SupabaseClient): Promise<DocRules> {
  const [{ data: rows }, { data: s }] = await Promise.all([
    supabase.from("document_requirements").select("occupant_type, doc_key, level"),
    supabase.from("property_settings").select("other_doc_label").maybeSingle(),
  ]);
  const rules: DocRules = {
    single: { ...DEFAULT_DOC_RULES.single },
    couple: { ...DEFAULT_DOC_RULES.couple },
    otherLabel: s?.other_doc_label ?? null,
  };
  for (const r of rows ?? []) {
    const level = r.level as DocLevel;
    if (!DOC_LEVELS.includes(level)) continue;
    if (r.occupant_type === "single" && (r.doc_key === "ktp_tenant" || r.doc_key === "other")) rules.single[r.doc_key as "ktp_tenant" | "other"] = level;
    if (r.occupant_type === "married_couple" && r.doc_key in rules.couple) rules.couple[r.doc_key as DocKey] = level;
  }
  return rules;
}

// What a kontrakan asks: one tenant for the whole house, whose husband's KTP and
// marriage book can be asked for too (there is no separate "couple" there).
export const houseDocs = (r: DocRules) => ({ ktp: r.single.ktp_tenant, husband: r.couple.ktp_husband, proof: r.couple.marriage_proof, other: r.single.other });

// Short Indonesian/English list of what's required, e.g. for hints.
export function requiredSummary(rules: DocRules, couple: boolean, otherLabel: string): [string, string] {
  const r = couple ? rules.couple : rules.single;
  const id: string[] = [];
  const en: string[] = [];
  if (r.ktp_tenant === "required") { id.push(couple ? "KTP istri" : "KTP penghuni"); en.push(couple ? "wife's KTP" : "tenant's KTP"); }
  if (couple && rules.couple.ktp_husband === "required") { id.push("KTP suami"); en.push("husband's KTP"); }
  if (couple && rules.couple.marriage_proof === "required") { id.push("buku nikah atau KK"); en.push("marriage book or KK"); }
  if (r.other === "required") { id.push(otherLabel); en.push(otherLabel); }
  if (id.length === 0) return ["Tidak ada dokumen wajib.", "No documents required."];
  return [`Wajib ${id.join(", ")}.`, `Required: ${en.join(", ")}.`];
}
