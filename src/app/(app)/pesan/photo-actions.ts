"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { kosFile, requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { planHas } from "@/lib/plan";
import { PHOTO_MAX } from "@/lib/wa-library";

// Photos of the kos to send along with a message: files in the private
// facility-photos bucket, under <kos>/pesan/. No table: the folder is the list.
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

export async function addKosPhoto(form: FormData): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return t("Hanya pemilik yang bisa menambah foto.", "Only an owner can add photos.");
  if (!planHas(user.plan, "pro")) return t("Foto kos di pesan ada di paket Pro ke atas.", "Photos of the kos in a message come with Pro and up.");
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size) return t("Pilih foto dulu.", "Choose a photo first.");
  if (!TYPES[file.type]) return t("Foto harus JPG, PNG, atau WebP.", "The photo must be JPG, PNG or WebP.");
  if (file.size > 5 * 1024 * 1024) return t("Foto maksimal 5 MB.", "The photo can be at most 5 MB.");
  const bucket = (await createClient()).storage.from("facility-photos");
  const { data: have } = await bucket.list(await kosFile("pesan"), { limit: PHOTO_MAX + 1 });
  if ((have?.length ?? 0) >= PHOTO_MAX) return t(`Maksimal ${PHOTO_MAX} foto. Hapus satu dulu.`, `At most ${PHOTO_MAX} photos. Delete one first.`);
  const { error } = await bucket.upload(await kosFile(`pesan/${crypto.randomUUID()}.${TYPES[file.type]}`), file, { contentType: file.type });
  if (error) return t("Foto gagal diunggah. Coba lagi.", "The photo couldn't upload. Try again.");
  revalidatePath("/pesan");
  return null;
}

export async function deleteKosPhoto(name: string): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner" || !NAME.test(name)) return t("Foto tidak dikenal.", "Unknown photo.");
  const { error } = await (await createClient()).storage.from("facility-photos").remove([await kosFile("pesan/" + name)]);
  if (error) return t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.");
  revalidatePath("/pesan");
  return null;
}
