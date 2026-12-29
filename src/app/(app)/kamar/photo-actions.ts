"use server";

import { revalidatePath } from "next/cache";
import { kosFile, requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { planHas } from "@/lib/plan";
import { cleanSpot } from "@/lib/room-photos";
import { createClient } from "@/lib/supabase/server";
import { taskPhoto } from "@/lib/task-photo";

export type PhotoState = { error: string | null };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "facility-photos";

// Owner or staff: one spot of a room, when a tenant moves in or leaves. Taken
// again: the new one replaces the old. The picture is made small and loses its
// location first.
export async function saveRoomPhoto(tenancyId: string, moment: "in" | "out", rawSpot: string, form: FormData): Promise<PhotoState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  const spot = cleanSpot(rawSpot);
  if (!UUID.test(tenancyId) || !["in", "out"].includes(moment) || !spot) return { error: t("Data tidak dikenal.", "Unknown record.") };
  if (!planHas(user.plan, "pro")) return { error: t("Foto kamar ada di paket Pro.", "Room photos come with Pro.") };
  const photo = await taskPhoto(form.get("photo"));
  if (photo === "bad" || !photo) return { error: t("Fotonya tidak terbaca. Coba foto lain.", "That photo can't be read. Try another one.") };

  const supabase = await createClient();
  const { data: old } = await supabase.from("room_photos").select("id, path").eq("tenancy_id", tenancyId).eq("moment", moment).eq("spot", spot).maybeSingle();
  const path = await kosFile(`cek/${tenancyId}/${crypto.randomUUID()}.jpg`);
  const files = supabase.storage.from(BUCKET);
  const { error: upErr } = await files.upload(path, Buffer.from(photo, "base64"), { contentType: "image/jpeg" });
  if (upErr) return { error: t("Foto gagal diunggah. Coba lagi.", "The photo couldn't upload. Try again.") };
  const { data, error } = old
    ? await supabase.from("room_photos").update({ path }).eq("id", old.id).select("id")
    : await supabase.from("room_photos").insert({ tenancy_id: tenancyId, moment, spot, path }).select("id");
  if (error || !data?.length) {
    await files.remove([path]);
    return { error: error ? await friendlyError(error.message, t("Foto belum tersimpan. Coba lagi.", "The photo wasn't saved. Try again.")) : t("Foto lama hanya bisa diganti pemilik.", "Only the owner can replace an older photo.") };
  }
  if (old) await files.remove([old.path]);
  revalidatePath("/kamar", "layout");
  return { error: null };
}

export async function deleteRoomPhoto(id: string): Promise<PhotoState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(id)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { data, error } = await supabase.from("room_photos").delete().eq("id", id).select("path");
  if (error || !data?.length) return { error: error ? await friendlyError(error.message, t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.")) : t("Foto lama hanya bisa dihapus pemilik.", "Only the owner can delete an older photo.") };
  await supabase.storage.from(BUCKET).remove([data[0].path]);
  revalidatePath("/kamar", "layout");
  return { error: null };
}
