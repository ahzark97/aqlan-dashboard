"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type CategoriesState = { ok: string | null; error: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner only: rename, hide and reorder expense categories, and add one.
// The form sends rows in their new order: id, name, hidden.
export async function saveCategories(_prev: CategoriesState, formData: FormData): Promise<CategoriesState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const ids = formData.getAll("id").map(String);
  const names = formData.getAll("name").map((v) => String(v).trim().replace(/\s+/g, " "));
  const hidden = new Set(formData.getAll("hidden").map(String));
  const fresh = String(formData.get("new_name") ?? "").trim().replace(/\s+/g, " ");

  const seen = new Set<string>();
  for (const n of [...names, ...(fresh ? [fresh] : [])]) {
    if (n.length < 2 || n.length > 40) return { ok: null, error: t("Nama jenis 2–40 huruf.", "Category names are 2–40 characters.") };
    const k = n.toLowerCase();
    if (seen.has(k)) return { ok: null, error: t(`"${n}" muncul dua kali.`, `"${n}" appears twice.`) };
    seen.add(k);
  }
  if (ids.some((id) => !UUID.test(id))) return { ok: null, error: t("Data tidak valid. Muat ulang halaman.", "Invalid data. Reload the page.") };

  const supabase = await createClient();
  // Give everything a temporary name first, so swapping two names doesn't
  // hit the unique-name rule halfway.
  for (const [i, id] of ids.entries()) {
    const { error } = await supabase.from("expense_categories").update({ name: `~${i}~${id.slice(0, 8)}` }).eq("id", id);
    if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  for (const [i, id] of ids.entries()) {
    const { error } = await supabase
      .from("expense_categories")
      .update({ name: names[i], hidden: hidden.has(id), sort_order: (i + 1) * 10 })
      .eq("id", id);
    if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  if (fresh) {
    const { error } = await supabase.from("expense_categories").insert({ name: fresh, sort_order: (ids.length + 1) * 10 });
    if (error) return { ok: null, error: t("Gagal menambah jenis. Coba lagi.", "Couldn't add the category. Try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: fresh ? t(`"${fresh}" ditambahkan.`, `"${fresh}" added.`) : t("Jenis pengeluaran disimpan.", "Categories saved."), error: null };
}
