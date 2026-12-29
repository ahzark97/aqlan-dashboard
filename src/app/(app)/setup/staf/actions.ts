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
  const { data, error } = await supabase.rpc("create_staff_invite", { p_name: name, p_finance: form.get("keuangan") === "on" && form.get("peran") !== "cleaner" });
  if (error || !data) return { error: await friendlyError(error?.message ?? "", t("Undangan belum bisa dibuat. Coba lagi.", "The invite couldn't be created. Try again.")) };
  // The role goes on the invite, so the person can't choose their own.
  const role = String(form.get("peran") ?? "caretaker");
  if (role !== "caretaker") {
    const { error: roleError } = await supabase.rpc("set_invite_role", { p_token: data, p_role: role });
    if (roleError) {
      // Never leave an invite behind with more access than was chosen.
      const { data: latest } = await supabase.from("staff_invites").select("id").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (latest) await supabase.from("staff_invites").delete().eq("id", latest.id);
      return { error: t("Undangan belum bisa dibuat. Coba lagi.", "The invite couldn't be created. Try again.") };
    }
  }
  revalidatePath("/setup/staf");
  return { error: null, name, link: await joinLink(data) };
}

async function joinLink(token: string) {
  const origin = (await headers()).get("origin") ?? "";
  const base = /^http:\/\/localhost:\d+$/.test(origin) ? origin : SITE_URL;
  return `${base}/gabung?kode=${token}`;
}

// For a lost link: the old one stops working.
export async function renewInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  await requireActiveUser();
  const { t } = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renew_staff_invite", { p_id: String(form.get("id") ?? "") });
  if (error || !data) return { error: await friendlyError(error?.message ?? "", t("Tautan baru belum bisa dibuat. Coba lagi.", "A new link couldn't be made. Try again.")) };
  revalidatePath("/setup/staf");
  return { error: null, link: await joinLink(data) };
}

// Works after a plan ends too: hiding the money must always be possible.
export async function setStaffFinance(id: string, on: boolean): Promise<InviteState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_finance", { p_user_id: id, p_on: on });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath("/setup/staf");
  return { error: null };
}

export async function setStaffRole(id: string, role: string): Promise<InviteState> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_role", { p_user_id: id, p_role: role });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath("/setup/staf");
  return { error: null };
}

export async function cancelInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  await requireActiveUser();
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("staff_invites").delete().eq("id", String(form.get("id") ?? ""));
  if (error) return { error: await friendlyError(error.message, t("Undangan belum bisa dibatalkan. Coba lagi.", "The invite couldn't be cancelled. Try again.")) };
  revalidatePath("/setup/staf");
  return { error: null };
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
