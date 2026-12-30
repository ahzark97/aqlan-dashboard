"use server";

import { revalidatePath } from "next/cache";
import { kosFile, requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { FORM_METHODS } from "@/lib/pay-methods";
import { normalizeWhatsapp } from "@/lib/phone";
import { isRoomCode } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";

export type DayState = { error: string | null; ok?: string; field?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Owner or admin: a guest who paid. The database checks the room, the dates,
// the price and the plan (book_day_rent, 0095).
export async function bookDayRent(code: string, _prev: DayState, form: FormData): Promise<DayState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (!user.profile.manages) return { error: t("Hanya pemilik atau admin yang bisa mencatat ini.", "Only an owner or admin can record this.") };
  if (!isRoomCode(code)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
  const whatsapp = normalizeWhatsapp(String(form.get("whatsapp") ?? ""));
  const start = String(form.get("start") ?? ""), days = Number(form.get("days")), people = Number(form.get("people")), method = String(form.get("method") ?? "");
  if (name.length < 2) return { error: t("Isi nama tamunya.", "Enter the guest's name."), field: "name" };
  if (!whatsapp) return { error: t("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "Not a valid WhatsApp number. Example: 0812 3456 7890."), field: "whatsapp" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return { error: t("Isi tanggal mulainya.", "Enter the first day."), field: "start" };
  if (!FORM_METHODS.includes(method as (typeof FORM_METHODS)[number])) return { error: t("Pilih cara bayarnya.", "Choose how they paid.") };

  const supabase = await createClient(), file = form.get("ktp");
  let path: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (!TYPES[file.type] || file.size > 5 * 1024 * 1024) return { error: t("Foto KTP harus JPG, PNG, atau WebP, maksimal 5 MB.", "The ID photo must be a JPG, PNG or WebP of at most 5 MB."), field: "ktp" };
    path = await kosFile(`harian/${crypto.randomUUID()}.${TYPES[file.type]}`);
    const { error } = await supabase.storage.from("tenant-docs").upload(path, file, { contentType: file.type });
    if (error) return { error: t("Foto KTP gagal diunggah. Coba lagi.", "The ID photo couldn't be uploaded. Try again."), field: "ktp" };
  }
  const { error } = await supabase.rpc("book_day_rent", { p_room_code: code, p_name: name, p_whatsapp: whatsapp, p_people: people, p_start: start, p_days: days, p_method: method, p_note: String(form.get("note") ?? "").slice(0, 120) || null, p_ktp: path });
  if (error) {
    if (path) await supabase.storage.from("tenant-docs").remove([path]);
    return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  }
  revalidatePath("/", "layout");
  return { error: null, ok: t(`${name} tercatat, sudah lunas. Kwitansinya bisa langsung dikirim.`, `${name} is recorded, paid. You can send the receipt right away.`) };
}

export async function cancelDayRent(id: string, keep: boolean): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (!user.profile.manages || !UUID.test(id)) return t("Hanya pemilik atau admin yang bisa membatalkan.", "Only an owner or admin can cancel this.");
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("cancel_day_rent", { p_id: id, p_keep: keep });
  if (error) return friendlyError(error.message, t("Belum dibatalkan. Coba lagi.", "Not cancelled. Try again."));
  // The photo has no use any more. An admin can't remove files; then it goes three months later.
  if (path && user.profile.role === "owner") {
    const { data: gone } = await supabase.storage.from("tenant-docs").remove([String(path)]);
    if (gone?.length) await supabase.rpc("forget_day_ktp", { p_id: id });
  }
  revalidatePath("/", "layout");
  return null;
}
