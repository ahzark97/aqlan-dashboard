import type { SupabaseClient } from "@supabase/supabase-js";

// The owner's expense categories (migration 0048). Built-ins are linked to
// the old enum; the owner can rename, hide and reorder them, and add more.
export type ExpenseCategory = { id: string; name: string; builtin: string | null; hidden: boolean; sort: number };

// The seeded Indonesian names and their English labels. A built-in the owner
// hasn't renamed shows its English label in English.
const DEFAULT_NAME: Record<string, [string, string]> = {
  listrik_gedung: ["Listrik gedung", "Building power"],
  air_pam: ["Air PAM", "Water (PAM)"],
  internet: ["Internet", "Internet"],
  gaji_penjaga: ["Gaji penjaga", "Caretaker's pay"],
  layanan_online: ["Layanan online", "Online services"],
  komisi: ["Komisi agen", "Agent commission"],
  perawatan: ["Perawatan gedung", "Building upkeep"],
  lainnya: ["Lainnya", "Other"],
};

// Created automatically (commission at move-in, upkeep from Fasilitas), so
// they aren't offered when adding a bill by hand.
export const AUTO_CATEGORIES = new Set(["komisi", "perawatan"]);

export function categoryLabel(c: { name: string; builtin: string | null }, lang: "id" | "en"): string {
  const d = c.builtin ? DEFAULT_NAME[c.builtin] : undefined;
  if (lang === "en" && d && c.name === d[0]) return d[1];
  return c.name;
}

export async function listCategories(supabase: SupabaseClient): Promise<ExpenseCategory[]> {
  const { data } = await supabase
    .from("expense_categories")
    .select("id, name, builtin, hidden, sort_order")
    .order("sort_order")
    .order("name");
  return (data ?? []).map((c) => ({ id: c.id, name: c.name, builtin: c.builtin, hidden: c.hidden, sort: c.sort_order }));
}

// Costs many kos have that aren't built in. Offered in the form and only
// created when the owner picks one, so nobody gets a list they don't need.
const SUGGESTED: [string, string][] = [
  ["Legalitas & izin", "Permits & legal"],
  ["Kebersihan & sampah", "Cleaning & rubbish"],
  ["Keamanan", "Security"],
  ["Gas & air minum", "Gas & drinking water"],
  ["Pajak (PBB)", "Property tax"],
];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function suggested(cats: ExpenseCategory[], lang: "id" | "en"): string[] {
  return SUGGESTED.filter((names) => !cats.some((c) => names.some((n) => same(n, c.name)))).map(([id, en]) => (lang === "en" ? en : id));
}

export const MAX_NAME = 40; // the database's own limit

// The id for a type's name: the one that exists (shown again if it was
// hidden), or a new one. Null when it can't be saved.
export async function categoryNamed(supabase: SupabaseClient, name: string): Promise<string | null> {
  const found = (await listCategories(supabase)).find((c) => same(c.name, name) || same(categoryLabel(c, "en"), name));
  if (found) {
    if (found.hidden) await supabase.from("expense_categories").update({ hidden: false }).eq("id", found.id);
    return found.id;
  }
  const { data, error } = await supabase.from("expense_categories").insert({ name, sort_order: 500 }).select("id").single();
  if (error) console.error("categoryNamed", error.message);
  return data?.id ?? null;
}

// Categories to pick from when adding a bill by hand.
export function pickable(cats: ExpenseCategory[], lang: "id" | "en") {
  return cats
    .filter((c) => !c.hidden && !(c.builtin && AUTO_CATEGORIES.has(c.builtin)))
    .map((c) => ({ id: c.id, label: categoryLabel(c, lang), builtin: c.builtin }));
}
