"use server";

import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n";
import { devices, giveCode, readCode } from "@/lib/second-step";
import { createClient } from "@/lib/supabase/server";

export type CodeState = { error: string | null };

export async function enterCode(toPassword: boolean, _prev: CodeState, form: FormData): Promise<CodeState> {
  const { t } = await getT();
  const code = readCode(form.get("kode"));
  if (!code) return { error: t("Ketik 6 angka dari aplikasi autentikator.", "Type the 6 digits from your authenticator app.") };
  const supabase = await createClient();
  const list = await devices(supabase);
  if (!list.length) redirect("/login");
  const error = await giveCode(supabase, list.map((d) => d.id), code, t);
  if (error) return { error };
  redirect(toPassword ? "/login/atur-sandi" : "/");
}
