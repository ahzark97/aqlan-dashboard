"use server";

import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { SIGNATURE_BUCKET, isPng, signaturePaths } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";

export type SignatureState = { error: string | null };
const MAX = 600_000;

export async function saveSignature(_prev: SignatureState, form: FormData): Promise<SignatureState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa menandatangani.", "Only an owner can sign.") };
  const file = form.get("ttd");
  const bytes = file instanceof File && file.size > 0 && file.size <= MAX ? new Uint8Array(await file.arrayBuffer()) : null;
  // The page always sends a PNG, whatever photo was chosen.
  if (!bytes || !isPng(bytes)) return { error: t("Tanda tangan belum terbaca. Coba lagi.", "The signature couldn't be read. Try again.") };
  const supabase = await createClient();
  const [path] = await signaturePaths();
  const { error } = await supabase.storage.from(SIGNATURE_BUCKET).upload(path, bytes, { contentType: "image/png", upsert: true });
  if (error) {
    console.error("saveSignature", error.message);
    return { error: t("Belum tersimpan. Coba lagi.", "Not saved. Try again.") };
  }
  redirect("/akun/tanda-tangan?simpan=ok");
}

export async function removeSignature() {
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return;
  const supabase = await createClient();
  await supabase.storage.from(SIGNATURE_BUCKET).remove(await signaturePaths());
  redirect("/akun/tanda-tangan");
}
