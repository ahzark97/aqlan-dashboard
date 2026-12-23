"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { requireActiveUser, kosFile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { CONDITIONS, SHARED_CODE, type Condition } from "@/lib/facilities";
import { ROOM_CODE, isRoomCode } from "@/lib/rooms";

export type FacilityState = { error: string | null; field?: string; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CODE = ROOM_CODE;
const EVENTS = ["pembelian", "perbaikan", "penggantian"] as const;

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
  const { t } = await getT();
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: t("Barang tidak dikenal.", "Unknown item.") };
  const condition = String(formData.get("condition") ?? "") as Condition;
  if (!CONDITIONS.includes(condition)) return { error: t("Pilih kondisi.", "Choose a condition.") };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);

  const supabase = await createClient();
  const { error } = await supabase
    .from("facility_events")
    .insert({ item_id: itemId, event_type: "pemeriksaan", condition_after: condition, notes: notes || null });
  if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  return done(code, t("Kondisi tercatat.", "Condition recorded."));
}

// Repair, replacement or purchase, with cost (counted as an expense).
export async function recordEvent(code: string, itemId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: t("Barang tidak dikenal.", "Unknown item.") };
  const p = `ev-${itemId.slice(0, 8)}`;
  const type = String(formData.get("event_type") ?? "") as (typeof EVENTS)[number];
  if (!EVENTS.includes(type)) return { error: t("Pilih jenis catatan.", "Choose the record type."), field: `${p}-type` };
  const date = String(formData.get("event_date") ?? "");
  if (!DATE.test(date)) return { error: t("Isi tanggal.", "Enter the date."), field: `${p}-date` };
  const rawCost = String(formData.get("cost") ?? "").trim();
  const cost = rawCost ? parseRupiah(rawCost) : 0;
  if (cost == null || cost < 0) return { error: t("Biaya tidak valid.", "The cost isn't valid."), field: `${p}-cost` };
  const after = String(formData.get("condition_after") ?? "tersedia") as Condition;
  if (!CONDITIONS.includes(after)) return { error: t("Pilih kondisi setelahnya.", "Choose the condition afterwards.") };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);

  const supabase = await createClient();
  const { error } = await supabase
    .from("facility_events")
    .insert({ item_id: itemId, event_type: type, event_date: date, cost, condition_after: after, notes: notes || null });
  if (error) {
    const msg = await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again."));
    return { error: msg, field: /tanggal/i.test(msg) ? `${p}-date` : undefined };
  }
  return done(code, t("Tercatat di riwayat.", "Added to the history."));
}

// "Sudah dicek semua": one check event per item, conditions unchanged.
export async function checkAll(code: string, itemIds: string[], _prev: FacilityState): Promise<FacilityState> {
  const { t } = await getT();
  void _prev;
  await requireActiveUser();
  if (!validCode(code) || !itemIds.length || !itemIds.every((id) => UUID.test(id))) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_items", { p_item_ids: itemIds });
  if (error) {
    if (error.code === "PGRST202") return { error: t("Database belum diperbarui (migrasi 0010). Hubungi pengembang.", "The database isn't updated yet (migration 0010). Contact the developer.") };
    return { error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  }
  return done(code, t(`${data} barang tercatat sudah dicek hari ini.`, `${data} items recorded as checked today.`));
}

// Owner only: add an extra item (e.g. a second chair, a new shared fridge).
export async function addItem(code: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa menambah barang.", "Only an owner can add items.") };
  if (!validCode(code)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };
  let typeId = String(formData.get("type_id") ?? "");
  const newName = String(formData.get("type_name") ?? "").trim().replace(/\s+/g, " ");
  if (typeId === "new") {
    if (newName.length < 2 || newName.length > 60) return { error: t("Isi nama barang (2–60 huruf).", "Enter the item name (2–60 characters)."), field: "add-name" };
  } else if (!UUID.test(typeId)) return { error: t("Pilih jenis barang.", "Choose the item type."), field: "add-type" };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 200);
  const location = String(formData.get("location") ?? "").trim().slice(0, 80);

  const supabase = await createClient();
  let roomId: string | null = null;
  if (code !== SHARED_CODE) {
    const { data: room } = await supabase.from("rooms").select("id").eq("code", code).maybeSingle();
    if (!room) return { error: t("Kamar tidak ditemukan.", "Room not found.") };
    roomId = room.id;
  } else if (!location) {
    return { error: t("Isi lokasinya (mis. dapur, lantai 2).", "Enter the location (e.g. kitchen, floor 2)."), field: "add-location" };
  }
  if (typeId === "new") {
    // Reuse a type with the same name; otherwise make one. It has no drawing,
    // so it shows a plain box until a photo is added.
    const { data: found } = await supabase.from("facility_types").select("id").ilike("name", newName.replace(/[%_\\]/g, "\\$&")).maybeSingle();
    if (found) typeId = found.id;
    else {
      const { data: made, error: typeError } = await supabase
        .from("facility_types")
        .insert({ name: newName, per_room: code !== SHARED_CODE, sort_order: 900 })
        .select("id")
        .single();
      if (typeError || !made) return { error: await friendlyError(typeError?.message ?? "", t("Gagal menambah barang. Coba lagi.", "Couldn't add the item. Try again.")) };
      typeId = made.id;
    }
  }
  const { error } = await supabase
    .from("facility_items")
    .insert({ facility_type_id: typeId, room_id: roomId, location_note: roomId ? null : location, notes: notes || null });
  if (error) return { error: await friendlyError(error.message, t("Gagal menambah barang. Coba lagi.", "Couldn't add the item. Try again.")) };
  return done(code, t("Barang ditambahkan.", "Item added."));
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Add or replace the photo of one item. Upload first, then swap the path,
// then remove the old file.
export async function savePhoto(code: string, itemId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: t("Barang tidak dikenal.", "Unknown item.") };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: t("Pilih foto dulu.", "Choose a photo first.") };
  if (!PHOTO_TYPES[file.type]) return { error: t("Foto harus JPG, PNG, atau WebP.", "The photo must be JPG, PNG or WebP.") };
  if (file.size > 5 * 1024 * 1024) return { error: t("Foto maksimal 5 MB.", "The photo can be at most 5 MB.") };

  const supabase = await createClient();
  const { data: item } = await supabase.from("facility_items").select("photo_path").eq("id", itemId).maybeSingle();
  if (!item) return { error: t("Barang tidak ditemukan.", "Item not found.") };

  const path = await kosFile(`${itemId}/${crypto.randomUUID()}.${PHOTO_TYPES[file.type]}`);
  const { error: upErr } = await supabase.storage.from("facility-photos").upload(path, file, { contentType: file.type });
  if (upErr) return { error: t("Foto gagal diunggah. Coba lagi.", "The photo couldn't upload. Try again.") };

  const { error } = await supabase.from("facility_items").update({ photo_path: path }).eq("id", itemId);
  if (error) {
    await supabase.storage.from("facility-photos").remove([path]);
    return { error: await friendlyError(error.message, t("Gagal menyimpan foto. Coba lagi.", "Couldn't save the photo. Try again.")) };
  }
  if (item.photo_path) await supabase.storage.from("facility-photos").remove([item.photo_path]);
  return done(code, t("Foto tersimpan.", "Photo saved."));
}

// Owner only: the room's prepaid electricity meter number (digits only).
export async function saveMeterNumber(code: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengubah nomor meter.", "Only an owner can change the meter number.") };
  if (!isRoomCode(code)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };
  const raw = String(formData.get("meter") ?? "").replace(/[\s.-]/g, "");
  if (raw && !/^[0-9]{6,20}$/.test(raw)) {
    return { error: t("Nomor meter hanya angka (6–20 digit).", "The meter number must be 6–20 digits."), field: "meter" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("rooms").update({ electricity_meter_no: raw || null }).eq("code", code).select("id");
  if (error || !data?.length) return { error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  return done(code, t("Nomor meter tersimpan.", "Meter number saved."));
}

// Owner only: a building meter's number (meters that serve no single room).
export async function saveBuildingMeter(meterId: string, _prev: FacilityState, formData: FormData): Promise<FacilityState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengubah nomor meter.", "Only an owner can change the meter number.") };
  if (!UUID.test(meterId)) return { error: t("Meter tidak dikenal.", "Unknown meter.") };
  const raw = String(formData.get("meter") ?? "").replace(/[\s.-]/g, "");
  if (raw && !/^[0-9]{6,20}$/.test(raw)) {
    return { error: t("Nomor meter hanya angka (6–20 digit).", "The meter number must be 6–20 digits."), field: "meter" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("building_meters").update({ meter_no: raw || null }).eq("id", meterId).select("id");
  if (error || !data?.length) return { error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  revalidatePath("/fasilitas");
  return { error: null, ok: t("Nomor meter tersimpan.", "Meter number saved.") };
}

// How many of an item a room has (e.g. two pillows). Staff may change it.
export async function setQuantity(code: string, itemId: string, quantity: number): Promise<FacilityState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!validCode(code) || !UUID.test(itemId)) return { error: t("Barang tidak dikenal.", "Unknown item.") };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    return { error: t("Jumlah harus 1 sampai 50.", "The quantity must be 1 to 50.") };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("facility_items").update({ quantity }).eq("id", itemId).select("id");
  if (error || !data?.length) return { error: await friendlyError(error?.message ?? "", t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  return done(code, t("Jumlah tersimpan.", "Quantity saved."));
}
