"use server";

import { isHouse } from "@/lib/house";
import { RENT_MAX, isRentMonths } from "@/lib/rent-term";

import { getT } from "@/lib/i18n";
import { dbMessage, friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser, kosFile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, parseRupiah } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";
import { houseDocs, loadDocRules, type DocLevel } from "@/lib/doc-rules";
import { allowedOccupants } from "@/lib/kos-profile";
import { bookableFrom, getRoom, isRoomCode } from "@/lib/rooms";
import { todayJakarta } from "@/lib/invoices";
import { readVehicles } from "@/lib/vehicles";

export type TenantFormState = { error: string | null; field?: string };

const MAX_FILE = 5 * 1024 * 1024; // matches the 'tenant-docs' bucket limit
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

type DocType = "ktp_tenant" | "ktp_husband" | "marriage_book" | "kk" | "other";

function text(formData: FormData, name: string, max = 120): string {
  return String(formData.get(name) ?? "").trim().slice(0, max);
}

function file(formData: FormData, name: string): File | null {
  const value = formData.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}

export async function addTenant(code: string, _prev: TenantFormState, formData: FormData): Promise<TenantFormState> {
  const { t, lang } = await getT();
  // ID documents are owner-only (RLS on tenant_documents and the private bucket).
  const user = await requireActiveUser();
  if (!user.profile.manages) return { error: t("Hanya pemilik yang boleh menambah penghuni.", "Only an owner may add tenants.") };
  if (!isRoomCode(code)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };

  // ---- Tenant ----
  const fullName = text(formData, "full_name", 100);
  const whatsapp = normalizeWhatsapp(text(formData, "whatsapp", 30));
  const occupation = text(formData, "occupation", 80);
  const emergencyName = text(formData, "emergency_contact_name", 100);
  const emergencyPhoneRaw = text(formData, "emergency_contact_phone", 30);
  const emergencyPhone = emergencyPhoneRaw ? normalizeWhatsapp(emergencyPhoneRaw) : null;
  // putri / putra / pasutri (older forms sent occupant_type).
  const who = String(formData.get("occupant") ?? (formData.get("occupant_type") === "married_couple" ? "pasutri" : "putri"));
  if (who !== "putri" && who !== "putra" && who !== "pasutri") return { error: t("Pilih tipe penghuni.", "Choose the tenant type.") };
  const couple = who === "pasutri";
  const husbandName = couple ? text(formData, "husband_name", 100) : "";

  if (fullName.length < 2) return { error: t("Isi nama lengkap penghuni.", "Enter the tenant's full name."), field: "full_name" };
  if (!whatsapp) return { error: t("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "Invalid WhatsApp number. Example: 0812 3456 7890."), field: "whatsapp" };
  if (emergencyPhoneRaw && !emergencyPhone) return { error: t("Nomor kontak darurat tidak valid.", "Invalid emergency contact number."), field: "emergency_contact_phone" };
  if (couple && husbandName.length < 2) return { error: t("Isi nama suami.", "Enter the husband's name."), field: "husband_name" };

  // ---- Tenancy ----
  const startDate = text(formData, "start_date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: t("Isi tanggal masuk.", "Enter the move-in date."), field: "start_date" };
  const entry = formData.get("entry");
  if (entry !== "new" && entry !== "existing") {
    return { error: t("Pilih: penghuni baru atau sudah tinggal sebelum aplikasi dipakai.", "Choose: new tenant, or already living here before the app."), field: "entry-new" };
  }
  const existing = entry === "existing";
  const monthlyRate = parseRupiah(formData.get("monthly_rate"));
  const deposit = parseRupiah(formData.get("deposit")) ?? 0;
  // The first-month promo is for new tenants only (spec §3).
  const hasIntro = !existing && formData.get("has_intro") === "on";
  const introRate = hasIntro ? parseRupiah(formData.get("intro_rate")) : null;
  const introMonths = hasIntro ? Number(formData.get("intro_months")) : 0;

  const house = await isHouse();
  const rentMonths = Number(formData.get("rent_months"));
  const household = Number(formData.get("household")) || null;
  if (house && !isRentMonths(rentMonths)) return { error: t("Pilih lama masa sewa.", "Choose the rent period."), field: "rent_months" };
  if (household !== null && (!Number.isInteger(household) || household < 1 || household > 30)) return { error: t("Jumlah orang 1–30.", "People living there: 1–30."), field: "household" };
  if (!monthlyRate || monthlyRate < 100_000 || monthlyRate > RENT_MAX(house)) return { error: t("Harga sewa tidak valid.", "The rent isn't valid."), field: "monthly_rate" };
  if (deposit > 50_000_000) return { error: t("Deposit tidak valid.", "The deposit isn't valid."), field: "deposit" };
  if (hasIntro) {
    if (!introRate || introRate < 100_000 || introRate > 50_000_000) return { error: t("Harga promo tidak valid.", "The promo rate isn't valid."), field: "intro_rate" };
    if (!Number.isInteger(introMonths) || introMonths < 1 || introMonths > 12)
      return { error: t("Lama promo harus 1–12 bulan.", "The promo must last 1–12 months."), field: "intro_months" };
  }

  // ---- Documents: what the owner asks for in Pengaturan (the database checks the required ones too) ----
  const supabase = await createClient();
  const rules = await loadDocRules(supabase);
  const otherLabel = rules.otherLabel ?? t("dokumen lain", "the other document");
  const lv: Record<"ktp" | "husband" | "proof" | "other", DocLevel> = house ? houseDocs(rules) : couple
    ? { ktp: rules.couple.ktp_tenant, husband: rules.couple.ktp_husband, proof: rules.couple.marriage_proof, other: rules.couple.other }
    : { ktp: rules.single.ktp_tenant, husband: "off", proof: "off", other: rules.single.other };
  const docs: { type: DocType; file: File; field: string }[] = [];
  const wanted: [keyof typeof lv, string, DocType, [string, string]][] = [
    ["ktp", "ktp_tenant", "ktp_tenant", ["Unggah foto KTP penghuni.", "Upload a photo of the tenant's KTP."]],
    ["husband", "ktp_husband", "ktp_husband", ["Unggah foto KTP suami.", "Upload a photo of the husband's KTP."]],
    // Proof of marriage: the marriage book or the family card (KK).
    ["proof", "marriage_book", formData.get("marriage_proof_type") === "kk" ? "kk" : "marriage_book", ["Unggah foto buku nikah atau KK.", "Upload a photo of the marriage book or KK."]],
    ["other", "other_doc", "other", [`Unggah ${otherLabel}.`, `Upload ${otherLabel}.`]],
  ];
  for (const [key, field, type, missing] of wanted) {
    if (lv[key] === "off") continue;
    const f = file(formData, field);
    if (!f) {
      if (lv[key] === "required") return { error: t(missing[0], missing[1]), field };
      continue;
    }
    docs.push({ type, file: f, field });
  }
  for (const d of docs) {
    if (!TYPES[d.file.type]) return { error: t("Dokumen harus berupa foto (JPG, PNG, WebP) atau PDF.", "The document must be a photo (JPG, PNG, WebP) or a PDF."), field: d.field };
    if (d.file.size > MAX_FILE) return { error: t("Ukuran dokumen maksimal 5 MB.", "The document can be at most 5 MB."), field: d.field };
  }
  if (docs.length > 0 && formData.get("docs_checked") !== "on") {
    return { error: t("Centang bahwa dokumen sudah dicocokkan dengan aslinya.", "Tick to confirm you checked the documents against the originals."), field: "docs_checked" };
  }

  const room = await getRoom(code);
  if (!room) return { error: t("Kamar tidak ditemukan.", "Room not found.") };
  // Someone still lives here: only a booking, from their planned move-out on.
  const from = bookableFrom(room, todayJakarta());
  if (room.status !== "kosong" && !from) return { error: t("Kamar ini tidak kosong. Muat ulang halaman.", "This room isn't empty. Reload the page.") };
  if (from && (existing || startDate < from)) {
    return { error: t(`Kamar ini baru bisa ditempati mulai ${formatDate(from)}.`, `This room is free from ${formatDate(from, "en")}.`), field: "start_date" };
  }
  {
    // Only who the kos types allow (couples are checked in the database too).
    const { data: kos } = await supabase.from("property_settings").select("kos_types").maybeSingle();
    const allowed = allowedOccupants((kos?.kos_types ?? []) as string[], house);
    if (!allowed.includes(who)) {
      return {
        error: couple
          ? t("Kos ini tidak menerima pasutri. Ubah jenis kos di Data Kos.", "This kos doesn't take married couples. Change the kos type in Kos Details.")
          : who === "putra"
            ? t("Kos ini tidak menerima putra. Ubah jenis kos di Data Kos.", "This kos doesn't take men. Change the kos type in Kos Details.")
            : t("Kos ini tidak menerima putri. Ubah jenis kos di Data Kos.", "This kos doesn't take women. Change the kos type in Kos Details."),
      };
    }
  }

  // The price list is the owner's: an admin can't go below it.
  if (user.profile.role !== "owner") {
    const [{ data: s }, { data: r }] = await Promise.all([
      supabase.from("property_settings").select("rate_single, rate_putra, rate_couple, security_deposit_amount").maybeSingle(),
      supabase.from("room_rates").select("rate_single, rate_putra, rate_couple").eq("room_id", room.id).maybeSingle(),
    ]);
    const list = couple ? (r?.rate_couple ?? s?.rate_couple) : who === "putra" ? (r?.rate_putra ?? r?.rate_single ?? s?.rate_putra ?? s?.rate_single) : (r?.rate_single ?? s?.rate_single);
    if (list && monthlyRate < Number(list)) return { error: t("Sewa di bawah daftar harga hanya bisa diisi pemilik.", "Only the owner can set a rent below the price list."), field: "monthly_rate" };
    if (hasIntro) return { error: t("Harga promo hanya bisa diisi pemilik.", "Only the owner can give a promo rate."), field: "intro_rate" };
    if (!existing && deposit < Number(s?.security_deposit_amount ?? 0)) return { error: t("Deposit di bawah aturan hanya bisa diisi pemilik.", "Only the owner can set a lower deposit."), field: "deposit" };
  }

  const vehicles = readVehicles(formData);

  // 1. tenant row
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .insert({
      full_name: fullName,
      whatsapp,
      occupation: occupation || null,
      emergency_contact_name: emergencyName || null,
      emergency_contact_phone: emergencyPhone,
    })
    .select("id")
    .single();
  if (tenantError || !tenant) return { error: t("Gagal menyimpan data penghuni. Coba lagi.", "Couldn't save the tenant. Try again.") };

  const uploaded: string[] = [];
  const undo = async () => {
    // Remove what this attempt created, so a retry starts clean.
    if (uploaded.length) await supabase.storage.from("tenant-docs").remove(uploaded);
    await supabase.from("tenants").delete().eq("id", tenant.id); // documents cascade
  };

  // 2. documents into the private bucket, marked as checked by this owner
  for (const d of docs) {
    const path = await kosFile(`${tenant.id}/${d.type}-${crypto.randomUUID()}.${TYPES[d.file.type]}`);
    const { error } = await supabase.storage
      .from("tenant-docs")
      .upload(path, d.file, { contentType: d.file.type, upsert: false });
    if (error) {
      await undo();
      return { error: t("Gagal mengunggah dokumen. Periksa koneksi lalu coba lagi.", "Couldn't upload the documents. Check the connection and try again.") };
    }
    uploaded.push(path);
  }
  const now = new Date().toISOString();
  const { error: docError } = docs.length === 0 ? { error: null } : await supabase.from("tenant_documents").insert(
    docs.map((d, i) => ({
      tenant_id: tenant.id,
      doc_type: d.type,
      storage_path: uploaded[i],
      verified_by: user.id,
      verified_at: now,
    })),
  );
  if (docError) {
    await undo();
    return { error: t("Gagal menyimpan data dokumen. Coba lagi.", "Couldn't save the documents. Try again.") };
  }

  // Vehicles first, so a parking fee is on the first rent bill.
  if (vehicles?.length) {
    const { error } = await supabase.rpc("set_tenant_vehicles", { p_tenant_id: tenant.id, p_rows: vehicles });
    if (error) {
      await undo();
      return { error: await friendlyError(error.message, t("Gagal menyimpan kendaraan. Coba lagi.", "Couldn't save the vehicles. Try again.")) };
    }
  }

  // 3. the tenancy itself (one transaction in the database, see 0004_start_tenancy.sql)
  const { error: rpcError } = await supabase.rpc("start_tenancy", {
    p_tenant_id: tenant.id,
    p_room_id: room.id,
    p_occupant_type: couple ? "married_couple" : "single",
    p_husband_name: husbandName || null,
    p_start_date: startDate,
    p_monthly_rate: monthlyRate,
    p_intro_rate: introRate,
    p_intro_months: introMonths,
    p_deposit: deposit,
    p_existing: existing,
    ...(house ? { p_rent_months: rentMonths, p_household: household } : {}), // 0071
  });
  if (rpcError) {
    await undo();
    if (rpcError.code === "PGRST202") {
      return { error: t("Database belum diperbarui. Jalankan file 0004_start_tenancy.sql di Supabase (lihat docs/SETUP.md).", "The database isn't updated. Run 0004_start_tenancy.sql in Supabase (see docs/SETUP.md).") };
    }
    return rpcError.message.startsWith("Penghuni lama")
      ? { error: dbMessage(rpcError.message, lang), field: "start_date" }
      : { error: t("Gagal menyimpan sewa: ", "Couldn't save the stay: ") + dbMessage(rpcError.message, lang) };
  }

  // Single tenants: remember woman or man (couples stay empty).
  if (!couple && !house) {
    await supabase.from("tenancies").update({ tenant_gender: who === "putra" ? "male" : "female" }).eq("tenant_id", tenant.id).is("tenant_gender", null);
  }

  revalidatePath("/", "layout");
  redirect(`/kamar/${code}`);
}
