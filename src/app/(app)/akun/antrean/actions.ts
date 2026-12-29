"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { sendNotices } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";

// The database only lets the owner of Kozin's own kos do these.
export async function letIn(property: string): Promise<string | null> {
  const { t } = await getT();
  const { error } = await (await createClient()).rpc("let_in", { p_property: property });
  if (error) return t("Belum tersimpan. Coba lagi.", "Not saved. Try again.");
  after(() => sendNotices());
  revalidatePath("/akun", "layout");
  return null;
}

export async function setCloseOpen(on: boolean): Promise<string | null> {
  const { t } = await getT();
  const { error } = await (await createClient()).rpc("set_close_open", { p_on: on });
  if (error) return t("Belum tersimpan. Coba lagi.", "Not saved. Try again.");
  revalidatePath("/akun", "layout");
  return null;
}

export async function setHold(on: boolean): Promise<string | null> {
  const { t } = await getT();
  const { error } = await (await createClient()).rpc("set_signup_hold", { p_on: on });
  if (error) return t("Belum tersimpan. Coba lagi.", "Not saved. Try again.");
  revalidatePath("/akun", "layout");
  return null;
}
