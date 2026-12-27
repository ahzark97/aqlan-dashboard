"use server";

import { getT } from "@/lib/i18n";
import { parseCoords } from "@/lib/coords";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser, kosFile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type KosState = { error: string | null; field?: string };

const KOS_TYPES = ["putri", "putra", "campur", "pasutri"];
const CATEGORIES = ["kos", "kontrakan"];
const LOGO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_LOGO = 1024 * 1024; // matches the 'kos-logo' bucket limit

// Setup guide, step 1: the kos profile. Owner only. Stored in the single
// property_settings row, and can be changed again any time, except kos or kontrakan.
export async function saveKosDetails(_prev: KosState, formData: FormData): Promise<KosState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengisi data kos.", "Only an owner can fill in the kos details.") };

  const name = String(formData.get("property_name") ?? "").trim().replace(/\s+/g, " ");
  const address = String(formData.get("property_address") ?? "").trim().replace(/[ \t]+/g, " ");
  const category = String(formData.get("business_category") ?? "");
  // Kontrakan: any tenant, so the same as a mixed kos in the database.
  const types = category === "kontrakan" ? ["campur"] : [...new Set(formData.getAll("kos_types").map(String))].filter((x) => KOS_TYPES.includes(x));
  const opening = String(formData.get("opening_date") ?? "").trim();
  const coordsRaw = String(formData.get("coords") ?? "").trim();
  const coords = coordsRaw ? parseCoords(coordsRaw) : null;
  const logo = formData.get("logo");
  const removeLogo = formData.get("remove_logo") === "1";

  if (name.length < 2 || name.length > 80) return { error: t("Isi nama kos (2–80 huruf).", "Enter the kos name (2–80 characters)."), field: "property_name" };
  if (!CATEGORIES.includes(category)) return { error: t("Pilih kategori usaha.", "Choose the business category."), field: "business_category" };
  if (address.length < 5 || address.length > 300)
    return { error: t("Isi alamat kos (5–300 huruf).", "Enter the kos address (5–300 characters)."), field: "property_address" };
  if (types.length === 0) return { error: t("Pilih minimal satu jenis kos.", "Choose at least one kos type."), field: "kos_types" };
  if (opening && !/^\d{4}-\d{2}-\d{2}$/.test(opening)) return { error: t("Tanggal buka tidak valid.", "The opening date isn't valid."), field: "opening_date" };
  if (coordsRaw && !coords)
    return {
      error: t("Koordinat tidak terbaca. Contoh: -6.1617, 106.8452", "Couldn't read the coordinates. Example: -6.1617, 106.8452"),
      field: "coords",
    };

  const supabase = await createClient();
  const { data: current } = await supabase.from("property_settings").select("logo_path, business_category, other_doc_label, property_address").maybeSingle();
  // Chosen once, at the first save (the one that fills in the address).
  if (current?.property_address && category !== current.business_category)
    return { error: t("Kos dan kontrakan tidak bisa ditukar setelah disimpan.", "A boarding house and a house rental can't be swapped once saved."), field: "business_category" };
  let logoPath: string | null = current?.logo_path ?? null;
  const oldLogo = logoPath;

  if (logo instanceof File && logo.size > 0) {
    if (!LOGO_TYPES[logo.type]) return { error: t("Logo harus berupa gambar JPG, PNG, atau WebP.", "The logo must be a JPG, PNG or WebP image."), field: "logo" };
    if (logo.size > MAX_LOGO) return { error: t("Ukuran logo maksimal 1 MB.", "The logo can be at most 1 MB."), field: "logo" };
    const path = await kosFile(`logo-${crypto.randomUUID()}.${LOGO_TYPES[logo.type]}`);
    const { error: upErr } = await supabase.storage.from("kos-logo").upload(path, logo, { contentType: logo.type });
    if (upErr) return { error: t("Gagal mengunggah logo. Coba lagi.", "Couldn't upload the logo. Try again."), field: "logo" };
    logoPath = path;
  } else if (removeLogo) {
    logoPath = null;
  }

  const { error } = await supabase
    .from("property_settings")
    .update({
      property_name: name,
      property_address: address,
      business_category: category,
      kos_types: types,
      opening_date: opening || null,
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      logo_path: logoPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) {
    if (logoPath && logoPath !== oldLogo) await supabase.storage.from("kos-logo").remove([logoPath]);
    return { error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  // A kontrakan usually asks for the family card too: optional until the owner
  // decides otherwise (Pengaturan → Dokumen).
  if (category === "kontrakan" && current?.business_category !== "kontrakan" && !current?.other_doc_label) {
    await supabase.from("property_settings").update({ other_doc_label: "Kartu Keluarga (KK)" }).eq("id", true);
    await supabase.from("document_requirements").update({ level: "optional" }).eq("occupant_type", "single").eq("doc_key", "other").eq("level", "off");
  }
  // So are a couple's papers.
  if (category === "kontrakan" && current?.business_category !== "kontrakan") {
    await supabase.from("document_requirements").update({ level: "optional" }).eq("occupant_type", "married_couple").in("doc_key", ["ktp_husband", "marriage_proof"]).eq("level", "required");
  }
  // The old logo goes only once the new profile is saved.
  if (oldLogo && oldLogo !== logoPath) await supabase.storage.from("kos-logo").remove([oldLogo]);

  revalidatePath("/", "layout");
  redirect(formData.get("finished") ? "/setup?kos=saved" : "/setup?step=2&kos=saved");
}
