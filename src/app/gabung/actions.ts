"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { sendNotices } from "@/lib/notices";

export type JoinState = { error: string | null };

export async function joinKos(_prev: JoinState, form: FormData): Promise<JoinState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_staff_invite", { p_token: String(form.get("kode") ?? ""), p_full_name: String(form.get("nama") ?? "") });
  if (error) return { error: await friendlyError(error.message, t("Belum bisa bergabung. Coba lagi.", "Couldn't join. Try again.")) };
  after(() => sendNotices().catch((e) => console.error("notices:", e))); // tells the owner
  redirect("/");
}
