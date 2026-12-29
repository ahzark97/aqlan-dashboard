"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { sendNotices } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";

// Also open to owners whose plan has ended, so not requireActiveUser().
async function owner() {
  return (await getCurrentUser()).profile?.role === "owner";
}

export async function askClose(name: string, reason: string): Promise<string | null> {
  const { t } = await getT();
  if (!(await owner())) return t("Hanya pemilik yang bisa menghapus akun.", "Only an owner can delete the account.");
  const { error } = await (await createClient()).rpc("close_ask", { p_name: String(name).slice(0, 100), p_reason: String(reason) });
  if (error) return friendlyError(error.message, t("Permintaan belum tersimpan. Coba lagi.", "The request wasn't saved. Try again."));
  after(() => sendNotices().then(() => {}, () => {}));
  revalidatePath("/", "layout");
  return null;
}

export async function cancelClose(): Promise<string | null> {
  const { t } = await getT();
  if (!(await owner())) return t("Hanya pemilik yang bisa membatalkan.", "Only an owner can cancel this.");
  const { error } = await (await createClient()).rpc("close_cancel");
  if (error) return t("Belum dibatalkan. Coba lagi.", "Not cancelled yet. Try again.");
  revalidatePath("/", "layout");
  return null;
}
