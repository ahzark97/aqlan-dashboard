"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { sendEmail } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth";
import { esc, facts, kozinMail } from "@/lib/email-look";
import { SITE } from "@/lib/site";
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

// What an owner who thinks of leaving wants to say: one email to Kozin, and a
// reply goes straight to the owner.
export async function tellKozin(reason: "sulit" | "lain", message: string): Promise<string | null> {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return t("Hanya pemilik yang bisa mengirim ini.", "Only an owner can send this.");
  const text = String(message ?? "").trim().slice(0, 2000);
  if (text.length < 5) return t("Tulis pesannya dulu.", "Write your message first.");
  const { data } = await (await createClient()).from("property_settings").select("property_name").maybeSingle();
  const kos = String(data?.property_name ?? "Kozin"), why = reason === "sulit" ? "Sulit dipakai atau ada yang kurang" : "Alasan lain", from = user.profile.fullName;
  const failed = await sendEmail([SITE.email], {
    subject: `Ingin berhenti: ${kos}`.replace(/\s+/g, " "),
    text: [`Kos: ${kos}`, `Nama: ${from}`, `Email: ${user.email ?? "-"}`, `Alasan: ${why}`, "", text, "", "Pesan ini dari halaman Hapus akun. Belum tentu akunnya dihapus."].join("\n"),
    html: kozinMail({
      pic: "mail", title: "Pemilik ini ingin berhenti", preview: esc(text),
      body: facts([["Kos", esc(kos)], ["Nama", esc(from)], ["Email", esc(user.email ?? "-")], ["Alasan", why]]) + `<p style="margin:16px 0 0;padding:14px 16px;background:#f6f0e5;border-radius:14px;font-size:16px;line-height:25px;text-align:left;white-space:pre-wrap">${esc(text)}</p>`,
      foot: "Dari halaman Hapus akun. Belum tentu akunnya dihapus. Balas email ini untuk menjawab langsung.",
    }),
    ...(user.email ? { replyTo: user.email } : {}),
  });
  if (!failed) return null;
  console.error("close message email failed:", failed);
  return t(`Pesan belum terkirim. Tulis langsung ke ${SITE.email} ya.`, `The message wasn't sent. Please write to ${SITE.email} directly.`);
}

export async function cancelClose(): Promise<string | null> {
  const { t } = await getT();
  if (!(await owner())) return t("Hanya pemilik yang bisa membatalkan.", "Only an owner can cancel this.");
  const { error } = await (await createClient()).rpc("close_cancel");
  if (error) return t("Belum dibatalkan. Coba lagi.", "Not cancelled yet. Try again.");
  revalidatePath("/", "layout");
  return null;
}
