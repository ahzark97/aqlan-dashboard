"use server";

import { getT } from "@/lib/i18n";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type KosState = { error: string | null; field?: string };

const KOS_TYPES = ["putri", "putra", "campur", "pasutri"] as const;

// Setup wizard, step 1: the kos's name, address and type. Owner only.
export async function saveKosDetails(_prev: KosState, formData: FormData): Promise<KosState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengisi data kos.", "Only an owner can fill in the kos details.") };

  const name = String(formData.get("property_name") ?? "").trim().replace(/\s+/g, " ");
  const address = String(formData.get("property_address") ?? "").trim().replace(/[ \t]+/g, " ");
  const type = String(formData.get("kos_type") ?? "") as (typeof KOS_TYPES)[number];

  if (name.length < 2 || name.length > 80) return { error: t("Isi nama kos (2–80 huruf).", "Enter the kos name (2–80 characters)."), field: "property_name" };
  if (address.length < 5 || address.length > 300)
    return { error: t("Isi alamat kos (5–300 huruf).", "Enter the kos address (5–300 characters)."), field: "property_address" };
  if (!KOS_TYPES.includes(type)) return { error: t("Pilih jenis kos.", "Choose the kos type."), field: "kos_type" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("property_settings")
    .update({ property_name: name, property_address: address, kos_type: type, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return { error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };

  revalidatePath("/", "layout");
  redirect("/setup?saved=1");
}
