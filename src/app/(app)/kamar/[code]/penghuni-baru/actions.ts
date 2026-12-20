"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";

export type TenantFormState = { error: string | null; field?: string };

const MAX_FILE = 5 * 1024 * 1024; // matches the 'tenant-docs' bucket limit
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

type DocType = "ktp_tenant" | "ktp_husband" | "marriage_book";

function text(formData: FormData, name: string, max = 120): string {
  return String(formData.get(name) ?? "").trim().slice(0, max);
}

function file(formData: FormData, name: string): File | null {
  const value = formData.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}

export async function addTenant(code: string, _prev: TenantFormState, formData: FormData): Promise<TenantFormState> {
  // ID documents are owner-only (RLS on tenant_documents and the private bucket).
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: "Hanya pemilik yang boleh menambah penghuni." };
  if (!/^[0-9]-[0-9]+$/.test(code)) return { error: "Kamar tidak dikenal." };

  // ---- Tenant ----
  const fullName = text(formData, "full_name", 100);
  const whatsapp = normalizeWhatsapp(text(formData, "whatsapp", 30));
  const occupation = text(formData, "occupation", 80);
  const emergencyName = text(formData, "emergency_contact_name", 100);
  const emergencyPhoneRaw = text(formData, "emergency_contact_phone", 30);
  const emergencyPhone = emergencyPhoneRaw ? normalizeWhatsapp(emergencyPhoneRaw) : null;
  const couple = formData.get("occupant_type") === "married_couple";
  const husbandName = couple ? text(formData, "husband_name", 100) : "";

  if (fullName.length < 2) return { error: "Isi nama lengkap penghuni.", field: "full_name" };
  if (!whatsapp) return { error: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", field: "whatsapp" };
  if (emergencyPhoneRaw && !emergencyPhone) return { error: "Nomor kontak darurat tidak valid.", field: "emergency_contact_phone" };
  if (couple && husbandName.length < 2) return { error: "Isi nama suami.", field: "husband_name" };

  // ---- Tenancy ----
  const startDate = text(formData, "start_date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: "Isi tanggal masuk.", field: "start_date" };
  const entry = formData.get("entry");
  if (entry !== "new" && entry !== "existing") {
    return { error: "Pilih: penghuni baru atau sudah tinggal sebelum aplikasi dipakai.", field: "entry-new" };
  }
  const existing = entry === "existing";
  const monthlyRate = parseRupiah(formData.get("monthly_rate"));
  const deposit = parseRupiah(formData.get("deposit")) ?? 0;
  const hasIntro = formData.get("has_intro") === "on";
  const introRate = hasIntro ? parseRupiah(formData.get("intro_rate")) : null;
  const introMonths = hasIntro ? Number(formData.get("intro_months")) : 0;

  if (!monthlyRate || monthlyRate < 100_000 || monthlyRate > 50_000_000) return { error: "Harga sewa per bulan tidak valid.", field: "monthly_rate" };
  if (deposit > 50_000_000) return { error: "Deposit tidak valid.", field: "deposit" };
  if (hasIntro) {
    if (!introRate || introRate < 100_000 || introRate > 50_000_000) return { error: "Harga promo tidak valid.", field: "intro_rate" };
    if (!Number.isInteger(introMonths) || introMonths < 1 || introMonths > 12)
      return { error: "Lama promo harus 1–12 bulan.", field: "intro_months" };
  }

  // ---- Documents ----
  const docs: { type: DocType; file: File }[] = [];
  const ktp = file(formData, "ktp_tenant");
  if (!ktp) return { error: "Unggah foto KTP penghuni.", field: "ktp_tenant" };
  docs.push({ type: "ktp_tenant", file: ktp });
  if (couple) {
    const ktpHusband = file(formData, "ktp_husband");
    const marriageBook = file(formData, "marriage_book");
    if (!ktpHusband) return { error: "Unggah foto KTP suami.", field: "ktp_husband" };
    if (!marriageBook) return { error: "Unggah foto buku nikah.", field: "marriage_book" };
    docs.push({ type: "ktp_husband", file: ktpHusband }, { type: "marriage_book", file: marriageBook });
  }
  for (const d of docs) {
    if (!TYPES[d.file.type]) return { error: "Dokumen harus berupa foto (JPG, PNG, WebP) atau PDF.", field: d.type };
    if (d.file.size > MAX_FILE) return { error: "Ukuran dokumen maksimal 5 MB.", field: d.type };
  }
  if (formData.get("docs_checked") !== "on") {
    return { error: "Centang bahwa dokumen sudah dicocokkan dengan aslinya.", field: "docs_checked" };
  }

  const supabase = await createClient();

  const { data: room } = await supabase.from("room_overview").select("id, status").eq("code", code).maybeSingle();
  if (!room) return { error: "Kamar tidak ditemukan." };
  if (room.status !== "kosong") return { error: "Kamar ini tidak kosong. Muat ulang halaman." };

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
  if (tenantError || !tenant) return { error: "Gagal menyimpan data penghuni. Coba lagi." };

  const uploaded: string[] = [];
  const undo = async () => {
    // Remove what this attempt created, so a retry starts clean.
    if (uploaded.length) await supabase.storage.from("tenant-docs").remove(uploaded);
    await supabase.from("tenants").delete().eq("id", tenant.id); // documents cascade
  };

  // 2. documents into the private bucket, marked as checked by this owner
  for (const d of docs) {
    const path = `${tenant.id}/${d.type}-${crypto.randomUUID()}.${TYPES[d.file.type]}`;
    const { error } = await supabase.storage
      .from("tenant-docs")
      .upload(path, d.file, { contentType: d.file.type, upsert: false });
    if (error) {
      await undo();
      return { error: "Gagal mengunggah dokumen. Periksa koneksi lalu coba lagi." };
    }
    uploaded.push(path);
  }
  const now = new Date().toISOString();
  const { error: docError } = await supabase.from("tenant_documents").insert(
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
    return { error: "Gagal menyimpan data dokumen. Coba lagi." };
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
  });
  if (rpcError) {
    await undo();
    if (rpcError.code === "PGRST202") {
      return { error: "Database belum diperbarui. Jalankan file 0004_start_tenancy.sql di Supabase (lihat docs/SETUP.md)." };
    }
    return rpcError.message.startsWith("Penghuni lama")
      ? { error: rpcError.message, field: "start_date" }
      : { error: "Gagal menyimpan sewa: " + rpcError.message };
  }

  revalidatePath("/", "layout");
  redirect(`/kamar/${code}`);
}
