"use server";

import { sendEmail } from "@/lib/alerts";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { SITE } from "@/lib/site";

export type ContactState = { ok?: boolean; error?: string; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The landing page's contact form: one email to the founder, with the
// visitor's address as reply-to. Public, so it validates everything and
// drops bots that fill the hidden "website" field.
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const { t } = await getT();
  if (String(formData.get("website") ?? "")) return { ok: true }; // bot
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().slice(0, 120);
  const kos = String(formData.get("kos") ?? "").trim().slice(0, 80);
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  if (!name) return { error: t("Isi nama Anda.", "Enter your name."), field: "c-name" };
  if (!EMAIL.test(email)) return { error: t("Email belum benar.", "That email doesn't look right."), field: "c-email" };
  if (message.length < 5) return { error: t("Tulis pesan Anda.", "Write your message."), field: "c-message" };

  const lines = [`Nama: ${name}`, `Email: ${email}`, kos && `Kos: ${kos}`, "", message].filter((l) => l !== "");
  const failed = await sendEmail([SITE.email], {
    subject: `Pesan dari landing Kozin: ${name}`,
    text: lines.join("\n"),
    html: `<p><b>Nama:</b> ${esc(name)}<br><b>Email:</b> ${esc(email)}${kos ? `<br><b>Kos:</b> ${esc(kos)}` : ""}</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
    replyTo: email,
  });
  if (failed) {
    console.error("contact form email failed:", failed);
    return {
      error: t(
        `Pesan belum bisa terkirim. Kirim langsung ke ${SITE.email} ya.`,
        `The message couldn't be sent. Please email ${SITE.email} directly.`,
      ),
    };
  }
  return { ok: true };
}

const BANDS = ["1-3", "4-15", "16-30", "30+", "multi"];

// The optional question on the thank-you screen. Stores only the answer.
export async function saveRoomBand(band: string): Promise<{ ok: boolean }> {
  if (!BANDS.includes(band)) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("waitlist_survey").insert({ room_band: band });
  if (error) console.error("waitlist survey insert failed:", error.message);
  return { ok: !error };
}
