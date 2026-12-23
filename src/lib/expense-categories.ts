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

// Categories to pick from when adding a bill by hand.
export function pickable(cats: ExpenseCategory[], lang: "id" | "en") {
  return cats
    .filter((c) => !c.hidden && !(c.builtin && AUTO_CATEGORIES.has(c.builtin)))
    .map((c) => ({ id: c.id, label: categoryLabel(c, lang), builtin: c.builtin }));
}
