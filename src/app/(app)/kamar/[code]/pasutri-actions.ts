"use server";

import { getT } from "@/lib/i18n";
import { revalidatePath } from "next/cache";
import { requireActiveUser, kosFile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { repriceOpenRent } from "@/lib/open-rent";
import { parseRupiah } from "@/lib/format";
import { loadDocRules } from "@/lib/doc-rules";
import { isRoomCode } from "@/lib/rooms";

export type PasutriState = { error: string | null; field?: string; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_FILE = 5 * 1024 * 1024; // matches the 'tenant-docs' bucket limit
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

function file(formData: FormData, name: string): File | null {
  const v = formData.get(name);
  return v instanceof File && v.size > 0 ? v : null;
}

const ddmmyyyy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// Owner only: a single tenant marries and her husband moves in. The stay
// becomes a married couple's from a date: the husband's name and documents
// are added, and the new rent applies to rent bills from that date that
// nobody has paid yet. Earlier bills and payments stay as they are.
export async function becomeCouple(code: string, tenancyId: string, _prev: PasutriState, formData: FormData): Promise<PasutriState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengubah jenis penghuni.", "Only an owner can change the tenant type.") };
  if (!isRoomCode(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };

  const husbandName = String(formData.get("husband_name") ?? "").trim().slice(0, 100);
  const date = String(formData.get("couple_from") ?? "");
  const rateRaw = String(formData.get("couple_rate") ?? "").trim();
  const rate = parseRupiah(rateRaw);
  if (husbandName.length < 2) return { error: t("Isi nama suami.", "Enter the husband's name."), field: "husband_name" };
  if (!DATE.test(date)) return { error: t("Isi tanggal mulai.", "Enter the start date."), field: "couple_from" };
  if (!rate || rate < 100_000 || rate > 50_000_000) return { error: t("Harga sewa per bulan tidak valid.", "The monthly rent isn't valid."), field: "couple_rate" };

  const supabase = await createClient();
  const { data: tenancy } = await supabase
    .from("tenancies")
    .select("id, tenant_id, occupant_type, monthly_rate, intro_months, start_date, notes, rooms!inner(code)")
    .eq("id", tenancyId)
    .eq("rooms.code", code)
    .eq("status", "active")
    .maybeSingle();
  if (!tenancy) return { error: t("Data sewa tidak ditemukan. Muat ulang halaman.", "Stay not found. Reload the page.") };
  if (tenancy.occupant_type === "married_couple") return { error: t("Penghuni ini sudah tercatat pasutri.", "This tenant is already recorded as a married couple.") };
  if (date < tenancy.start_date) return { error: t("Tanggal mulai tidak boleh sebelum tanggal masuk.", "The start date can't be before the move-in date."), field: "couple_from" };

  const { data: kos } = await supabase.from("property_settings").select("kos_types").maybeSingle();
  const types = (kos?.kos_types ?? []) as string[];
  if (types.length > 0 && !types.includes("pasutri")) {
    return { error: t("Kos ini tidak menerima pasutri. Ubah jenis kos di Kos Saya.", "This kos doesn't take married couples. Change the kos type in My kos.") };
  }

  // Documents the owner's rules ask for from a couple.
  const rules = await loadDocRules(supabase);
  const docs: { type: string; file: File; field: string }[] = [];
  const wanted: [string, string, "required" | "optional" | "off", [string, string]][] = [
    ["ktp_husband", "ktp_husband", rules.couple.ktp_husband, ["Unggah foto KTP suami.", "Upload a photo of the husband's KTP."]],
    [
      "marriage_proof",
      formData.get("marriage_proof_type") === "kk" ? "kk" : "marriage_book",
      rules.couple.marriage_proof,
      ["Unggah foto buku nikah atau KK.", "Upload a photo of the marriage book or KK."],
    ],
  ];
  for (const [field, type, level, missing] of wanted) {
    if (level === "off") continue;
    const f = file(formData, field);
    if (!f) {
      if (level === "required") return { error: t(missing[0], missing[1]), field };
      continue;
    }
    if (!TYPES[f.type]) return { error: t("Dokumen harus berupa foto (JPG, PNG, WebP) atau PDF.", "The document must be a photo (JPG, PNG, WebP) or a PDF."), field };
    if (f.size > MAX_FILE) return { error: t("Ukuran dokumen maksimal 5 MB.", "The document can be at most 5 MB."), field };
    docs.push({ type, file: f, field });
  }
  if (docs.length > 0 && formData.get("couple_docs_checked") !== "on") {
    return { error: t("Centang bahwa dokumen sudah dicocokkan dengan aslinya.", "Tick to confirm you checked the documents against the originals."), field: "couple_docs_checked" };
  }

  // 1. documents into the private bucket
  const uploaded: string[] = [];
  const undo = async () => {
    if (uploaded.length) {
      await supabase.from("tenant_documents").delete().in("storage_path", uploaded);
      await supabase.storage.from("tenant-docs").remove(uploaded);
    }
  };
  for (const d of docs) {
    const path = await kosFile(`${tenancy.tenant_id}/${d.type}-${crypto.randomUUID()}.${TYPES[d.file.type]}`);
    const { error } = await supabase.storage.from("tenant-docs").upload(path, d.file, { contentType: d.file.type, upsert: false });
    if (error) {
      await undo();
      return { error: t("Gagal mengunggah dokumen. Periksa koneksi lalu coba lagi.", "Couldn't upload the documents. Check the connection and try again."), field: d.field };
    }
    uploaded.push(path);
  }
  if (docs.length) {
    const now = new Date().toISOString();
    const { error } = await supabase.from("tenant_documents").insert(
      docs.map((d, i) => ({
        tenant_id: tenancy.tenant_id,
        tenancy_id: tenancy.id,
        doc_type: d.type,
        storage_path: uploaded[i],
        verified_by: user.id,
        verified_at: now,
      })),
    );
    if (error) {
      await undo();
      return { error: t("Gagal menyimpan dokumen. Coba lagi.", "Couldn't save the documents. Try again.") };
    }
  }

  // 2. the stay becomes a couple's, with a note of the old rent
  const note = `Jadi pasutri sejak ${ddmmyyyy(date)} (sewa sebelumnya Rp${tenancy.monthly_rate.toLocaleString("id-ID")}).`;
  const { data: rows, error: tenancyError } = await supabase
    .from("tenancies")
    .update({
      occupant_type: "married_couple",
      husband_name: husbandName,
      monthly_rate: rate,
      notes: [tenancy.notes, note].filter(Boolean).join("\n").slice(0, 1000),
    })
    .eq("id", tenancy.id)
    .select("id");
  if (tenancyError || !rows?.length) {
    await undo();
    return { error: t("Gagal menyimpan perubahan. Coba lagi.", "Couldn't save the change. Try again.") };
  }

  // 3. the new rent on rent bills from that date that nobody has paid yet
  // (fees, discounts and promo months are kept)
  if (!(await repriceOpenRent(supabase, tenancy.id, { periodFrom: date })))
    return { error: t("Tercatat sebagai pasutri, tapi tagihan berikutnya gagal diperbarui. Cek di Pembayaran.", "Recorded as a married couple, but the next bill couldn't be updated. Check it in Payments.") };

  revalidatePath("/", "layout");
  return { error: null, ok: t("Tercatat sebagai pasutri.", "Recorded as a married couple.") };
}
