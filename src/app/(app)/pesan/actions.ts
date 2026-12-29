"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { isOwner, requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import { BODY_MAX, GROUP_LINK, LIBRARY, ownKey, readWifis, wrongFills, type Audience } from "@/lib/wa-library";

// The ready-made messages (0079). Owner only; the database checks it too.
export type MessageState = { error: string | null; ok?: string; key?: string };

const KEY = /^[a-z0-9_-]{2,60}$/;
const isAudience = (v: unknown): v is Audience => v === "calon" || v === "penghuni";

async function start() {
  const [{ t }, user] = await Promise.all([getT(), requireActiveUser()]);
  const failed = t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.");
  return { t, failed, owner: user.profile.manages, supabase: await createClient() };
}

export async function saveMessage(key: string | null, audience: Audience, title: string, body: string, group = ""): Promise<MessageState> {
  const { t, failed, owner, supabase } = await start();
  if (!owner) return { error: t("Hanya pemilik yang bisa mengubah pesan.", "Only an owner can change messages.") };
  if (!isAudience(audience) || (key !== null && !KEY.test(key))) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const known = LIBRARY.find((m) => m.key === key);
  const name = title.trim().replace(/\s+/g, " ");
  const text = body.replace(/\r\n/g, "\n").trim();
  if (!known && (name.length < 2 || name.length > 60)) return { error: t("Isi judulnya (2–60 huruf).", "Enter a title (2–60 characters).") };
  if (text.length < 5 || text.length > BODY_MAX) return { error: t(`Isi pesannya (5–${BODY_MAX} huruf).`, `Enter the message (5–${BODY_MAX} characters).`) };
  const wrong = wrongFills(text, audience);
  if (wrong.length) return { error: t(`Isian {${wrong[0]}} tidak bisa dipakai di sini.`, `The fill-in {${wrong[0]}} can't be used here.`) };
  // An own message moves to another group by getting another key.
  const id = known ? known.key : ownKey(key?.slice(-36) ?? crypto.randomUUID(), audience, group);
  if (!known && !KEY.test(id)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  if (key && key !== id) {
    const { error } = await supabase.from("quick_messages").update({ key: id }).eq("key", key);
    if (error) return { error: failed };
  }
  const { error } = await supabase.from("quick_messages").upsert({ key: id, audience, title: known ? null : name, body: text, updated_at: new Date().toISOString() }, { onConflict: "property_id,key" });
  if (error) return { error: await friendlyError(error.message, failed) };
  revalidatePath("/pesan");
  return { error: null, ok: t("Pesan disimpan.", "Message saved."), key: id };
}

// An own message goes away; a built-in one gets its first wording back.
export async function resetMessage(key: string): Promise<MessageState> {
  const { t, failed, owner, supabase } = await start();
  if (!owner || !KEY.test(key)) return { error: failed };
  const q = supabase.from("quick_messages");
  const { error } = key.startsWith("own-") ? await q.delete().eq("key", key) : await q.update({ body: null }).eq("key", key);
  if (error) return { error: failed };
  revalidatePath("/pesan");
  return { error: null, ok: key.startsWith("own-") ? t("Pesan dihapus.", "Message deleted.") : t("Kembali ke kata-kata bawaan.", "Back to the original wording.") };
}

export async function starMessage(key: string, audience: Audience, on: boolean): Promise<MessageState> {
  const { failed, owner, supabase } = await start();
  if (!owner || !KEY.test(key) || !isAudience(audience)) return { error: failed };
  const { error } = await supabase.from("quick_messages").upsert({ key, audience, pinned: on }, { onConflict: "property_id,key" });
  if (error) return { error: failed };
  revalidatePath("/pesan");
  return { error: null };
}

// Counts towards "most used". Never in the way: a failure is ignored.
export async function countMessage(key: string, audience: Audience): Promise<void> {
  const { owner, supabase } = await start();
  if (owner && KEY.test(key) && isAudience(audience)) await supabase.rpc("count_quick_message", { p_key: key, p_audience: audience });
}

export async function saveSecrets(_prev: MessageState, formData: FormData): Promise<MessageState> {
  const { t, failed, supabase } = await start();
  if (!(await isOwner())) return { error: t("Hanya pemilik yang bisa mengubah ini.", "Only an owner can change this.") };
  const read = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max) || null;
  // As WhatsApp copies it, with or without what comes after "?".
  const group = String(formData.get("group_link") ?? "").trim().split("?")[0];
  if (group && !GROUP_LINK.test(group)) return { error: t("Tautan grupnya belum benar. Di WhatsApp: buka info grup, Undang via tautan, lalu Salin tautan.", "That group link isn't right. In WhatsApp: open the group info, Invite via link, then Copy link.") };
  let more: unknown = null;
  try { more = formData.has("wifi_more") ? JSON.parse(String(formData.get("wifi_more"))) : null; } catch { return { error: failed }; }
  const { error } = await supabase
    .from("kos_secrets")
    .upsert({ wifi_name: read("wifi_name", 60), wifi_password: read("wifi_password", 80), gate_code: read("gate_code", 60), ...(more ? { wifi_more: readWifis(more) } : {}), ...(formData.has("group_link") ? { group_link: group || null } : {}), updated_at: new Date().toISOString() }, { onConflict: "property_id" });
  if (error) return { error: await friendlyError(error.message, failed) };
  revalidatePath("/pesan");
  revalidatePath("/fasilitas");
  return { error: null, ok: t("Tersimpan.", "Saved.") };
}
