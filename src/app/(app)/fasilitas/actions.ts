"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { CONDITIONS, SHARED_CODE, type Condition } from "@/lib/facilities";

export type FacilityState = { error: string | null; field?: string; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CODE = /^[0-9]-[0-9]+$/;
const EVENTS = ["pembelian", "perbaikan", "penggantian"] as const;

function friendly(message: string, fallback: string): string {
  return /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation|null value/i.test(message) ? message : fallback;
}

function validCode(code: string) {
  return code === SHARED_CODE || CODE.test(code);
}

function done(code: string, ok: string): FacilityState {
  revalidatePath(`/fasilitas/${code}`);
  revalidatePath("/fasilitas");
  revalidatePath("/");
  return { error: null, ok };
}

// Record a check of one item with the condition found.
export async function setCondition(code: string, itemId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: "Barang tidak dikenal." };
  const condition = String(formData.get("condition") ?? "") as Condition;
  if (!CONDITIONS.includes(condition)) return { error: "Pilih kondisi." };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);

  const supabase = await createClient();
  const { error } = await supabase
    .from("facility_events")
    .insert({ item_id: itemId, event_type: "pemeriksaan", condition_after: condition, notes: notes || null });
  if (error) return { error: friendly(error.message, "Gagal menyimpan. Coba lagi.") };
  return done(code, "Kondisi tercatat.");
}

// Repair, replacement or purchase, with cost (counted as an expense).
export async function recordEvent(code: string, itemId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: "Barang tidak dikenal." };
  const p = `ev-${itemId.slice(0, 8)}`;
  const type = String(formData.get("event_type") ?? "") as (typeof EVENTS)[number];
  if (!EVENTS.includes(type)) return { error: "Pilih jenis catatan.", field: `${p}-type` };
  const date = String(formData.get("event_date") ?? "");
  if (!DATE.test(date)) return { error: "Isi tanggal.", field: `${p}-date` };
  const rawCost = String(formData.get("cost") ?? "").trim();
  const cost = rawCost ? parseRupiah(rawCost) : 0;
  if (cost == null || cost < 0) return { error: "Biaya tidak valid.", field: `${p}-cost` };
  const after = String(formData.get("condition_after") ?? "tersedia") as Condition;
  if (!CONDITIONS.includes(after)) return { error: "Pilih kondisi setelahnya." };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);

  const supabase = await createClient();
  const { error } = await supabase
    .from("facility_events")
    .insert({ item_id: itemId, event_type: type, event_date: date, cost, condition_after: after, notes: notes || null });
  if (error) {
    const msg = friendly(error.message, "Gagal menyimpan. Coba lagi.");
    return { error: msg, field: /tanggal/i.test(msg) ? `${p}-date` : undefined };
  }
  return done(code, "Tercatat di riwayat.");
}

// "Sudah dicek semua": one check event per item, conditions unchanged.
export async function checkAll(code: string, itemIds: string[], _prev: FacilityState): Promise<FacilityState> {
  void _prev;
  await requireActiveUser();
  if (!validCode(code) || !itemIds.length || !itemIds.every((id) => UUID.test(id))) return { error: "Data tidak dikenal." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_items", { p_item_ids: itemIds });
  if (error) {
    if (error.code === "PGRST202") return { error: "Database belum diperbarui (migrasi 0010). Hubungi pengembang." };
    return { error: friendly(error.message, "Gagal menyimpan. Coba lagi.") };
  }
  return done(code, `${data} barang tercatat sudah dicek hari ini.`);
}

// Owner only: add an extra item (e.g. a second chair, a new shared fridge).
export async function addItem(code: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: "Hanya pemilik yang bisa menambah barang." };
  if (!validCode(code)) return { error: "Kamar tidak dikenal." };
  const typeId = String(formData.get("type_id") ?? "");
  if (!UUID.test(typeId)) return { error: "Pilih jenis barang.", field: "add-type" };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);
  const location = String(formData.get("location") ?? "").trim().slice(0, 80);

  const supabase = await createClient();
  let roomId: string | null = null;
  if (code !== SHARED_CODE) {
    const { data: room } = await supabase.from("rooms").select("id").eq("code", code).maybeSingle();
    if (!room) return { error: "Kamar tidak ditemukan." };
    roomId = room.id;
  } else if (!location) {
    return { error: "Isi lokasinya (mis. dapur, lantai 2).", field: "add-location" };
  }
  const { error } = await supabase
    .from("facility_items")
    .insert({ facility_type_id: typeId, room_id: roomId, location_note: roomId ? null : location, notes: notes || null });
  if (error) return { error: friendly(error.message, "Gagal menambah barang. Coba lagi.") };
  return done(code, "Barang ditambahkan.");
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Add or replace the photo of one item. Upload first, then swap the path,
// then remove the old file.
export async function savePhoto(code: string, itemId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: "Barang tidak dikenal." };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto dulu." };
  if (!PHOTO_TYPES[file.type]) return { error: "Foto harus JPG, PNG, atau WebP." };
  if (file.size > 5 * 1024 * 1024) return { error: "Foto maksimal 5 MB." };

  const supabase = await createClient();
  const { data: item } = await supabase.from("facility_items").select("photo_path").eq("id", itemId).maybeSingle();
  if (!item) return { error: "Barang tidak ditemukan." };

  const path = `${itemId}/${crypto.randomUUID()}.${PHOTO_TYPES[file.type]}`;
  const { error: upErr } = await supabase.storage.from("facility-photos").upload(path, file, { contentType: file.type });
  if (upErr) return { error: "Foto gagal diunggah. Coba lagi." };

  const { error } = await supabase.from("facility_items").update({ photo_path: path }).eq("id", itemId);
  if (error) {
    await supabase.storage.from("facility-photos").remove([path]);
    return { error: friendly(error.message, "Gagal menyimpan foto. Coba lagi.") };
  }
  if (item.photo_path) await supabase.storage.from("facility-photos").remove([item.photo_path]);
  return done(code, "Foto tersimpan.");
}
