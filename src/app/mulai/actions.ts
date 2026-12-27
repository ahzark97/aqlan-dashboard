"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { sendNotices } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { signupAllowed } from "@/lib/signup";

export type StartState = { error: string | null };

export async function createKos(_prev: StartState, form: FormData): Promise<StartState> {
  const { t } = await getT(false);
  if (!(await signupAllowed())) return { error: t("Pendaftaran belum dibuka.", "Sign-up isn't open yet.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_kos", {
    p_kos_name: String(form.get("kos") ?? ""),
    p_full_name: String(form.get("nama") ?? ""),
    p_trial: form.get("paket") !== "free",
  });
  if (error) return { error: await friendlyError(error.message, t("Kos belum bisa dibuat. Coba lagi.", "The kos couldn't be created. Try again.")) };
  after(() => sendNotices()); // tells Kozin someone new is setting up
  redirect("/setup");
}
