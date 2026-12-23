"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

// link: shown once; only its hash is stored.
export type InviteState = { error: string | null; link?: string; name?: string };

export async function inviteStaff(_prev: InviteState, form: FormData): Promise<InviteState> {
  await requireActiveUser();
  const { t } = await getT();
  const name = String(form.get("nama") ?? "").trim();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_staff_invite", { p_name: name });
  if (error || !data) return { error: await friendlyError(error?.message ?? "", t("Undangan belum bisa dibuat. Coba lagi.", "The invite couldn't be created. Try again.")) };
  const origin = (await headers()).get("origin") ?? "";
  const base = /^http:\/\/localhost:\d+$/.test(origin) ? origin : SITE_URL;
  revalidatePath("/setup/staf");
  return { error: null, name, link: `${base}/gabung?kode=${data}` };
}

export async function cancelInvite(form: FormData) {
  await requireActiveUser();
  const supabase = await createClient();
  await supabase.from("staff_invites").delete().eq("id", String(form.get("id") ?? ""));
  revalidatePath("/setup/staf");
}

// Allowed after a plan ends too: stopping someone's access must always work.
export async function removeStaff(_prev: InviteState, form: FormData): Promise<InviteState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_staff", { p_user_id: String(form.get("id") ?? "") });
  if (error) return { error: await friendlyError(error.message, t("Akses belum bisa dihentikan. Coba lagi.", "Access couldn't be stopped. Try again.")) };
  revalidatePath("/setup/staf");
  return { error: null };
}
