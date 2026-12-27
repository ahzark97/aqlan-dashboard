"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { sendNotices } from "@/lib/notices";
import { isPng } from "@/lib/signature";
import { inviteCode } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";

export type SignState = { error: string | null };

export async function signContract(_prev: SignState, form: FormData): Promise<SignState> {
  const { t } = await getT(false);
  const code = inviteCode(form.get("kode"));
  const again = { error: t("Tanda tangan belum terbaca. Coba lagi.", "The signature couldn't be read. Try again.") };
  if (!code) return { error: t("Tautan ini sudah tidak berlaku. Minta tautan baru ke pemilik kos.", "This link no longer works. Ask the kos owner for a new one.") };
  if (form.get("setuju") !== "on") return { error: t("Centang bahwa Anda sudah membaca dan setuju.", "Tick that you have read and agree.") };
  const file = form.get("ttd");
  const bytes = file instanceof File && file.size > 0 && file.size <= 290_000 ? new Uint8Array(await file.arrayBuffer()) : null;
  if (!bytes || !isPng(bytes)) return again;
  const supabase = await createClient();
  const { error } = await supabase.rpc("contract_sign", { p_token: code, p_name: String(form.get("nama") ?? ""), p_signature: Buffer.from(bytes).toString("base64") });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  after(() => sendNotices().catch((e) => console.error("notices:", e))); // tells the owner
  redirect(`/kontrak?kode=${code}`);
}
