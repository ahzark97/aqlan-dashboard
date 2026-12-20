"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type DocState = { error: string | null; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_FILE = 5 * 1024 * 1024; // matches the 'tenant-docs' bucket limit
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
// One current file per type, except "other" which can hold several.
const DOC_TYPES = ["ktp_tenant", "ktp_husband", "marriage_book", "kk", "other"] as const;

// Owner only: add a document, or replace the current one of the same type.
// The new file is saved first; only then are the old file and its record
// deleted, so a failed upload never leaves the tenant without a document.
export async function saveDocument(code: string, tenantId: string, tenancyId: string, _prev: DocState, formData: FormData): Promise<DocState> {
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: "Hanya pemilik yang bisa mengubah dokumen." };
  if (!/^[0-9]-[0-9]+$/.test(code) || !UUID.test(tenantId) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };

  const type = String(formData.get("doc_type") ?? "") as (typeof DOC_TYPES)[number];
  if (!DOC_TYPES.includes(type)) return { error: "Pilih jenis dokumen." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto atau PDF dokumennya." };
  if (!TYPES[file.type]) return { error: "Dokumen harus berupa foto (JPG, PNG, WebP) atau PDF." };
  if (file.size > MAX_FILE) return { error: "Ukuran dokumen maksimal 5 MB." };
  if (formData.get("checked") !== "on") return { error: "Centang bahwa foto sudah dicocokkan dengan dokumen aslinya." };

  const supabase = await createClient();
  const path = `${tenantId}/${type}-${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error: upErr } = await supabase.storage.from("tenant-docs").upload(path, file, { contentType: file.type });
  if (upErr) return { error: "Gagal mengunggah dokumen. Coba lagi." };

  const now = new Date().toISOString();
  const { data: inserted, error: insErr } = await supabase
    .from("tenant_documents")
    .insert({ tenant_id: tenantId, tenancy_id: tenancyId, doc_type: type, storage_path: path, verified_by: user.id, verified_at: now })
    .select("id")
    .single();
  if (insErr || !inserted) {
    await supabase.storage.from("tenant-docs").remove([path]);
    return { error: "Gagal menyimpan dokumen. Coba lagi." };
  }

  let replaced = false;
  if (type !== "other") {
    const { data: old } = await supabase
      .from("tenant_documents")
      .select("id, storage_path")
      .eq("tenant_id", tenantId)
      .eq("doc_type", type)
      .neq("id", inserted.id);
    if (old?.length) {
      await supabase.from("tenant_documents").delete().in("id", old.map((d) => d.id));
      await supabase.storage.from("tenant-docs").remove(old.map((d) => d.storage_path));
      replaced = true;
    }
  }

  revalidatePath(`/kamar/${code}`);
  return { error: null, ok: replaced ? "Dokumen diganti. Foto lama sudah dihapus." : "Dokumen ditambahkan." };
}
