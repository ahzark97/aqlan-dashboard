"use server";

import { sendEmail } from "@/lib/alerts";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { normalizeWhatsapp } from "@/lib/phone";
import { signupOpen } from "@/lib/signup";
import { SITE } from "@/lib/site";

export type ContactState = { ok?: boolean; error?: string; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The landing page's waitlist form: one email to the founder, with a
// link to the visitor's WhatsApp. Their own email is optional. Public, so it validates everything and
// drops bots that fill the hidden "website" field.
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const { t } = await getT();
  if (String(formData.get("website") ?? "")) return { ok: true }; // bot
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().slice(0, 120);
  const whatsapp = normalizeWhatsapp(String(formData.get("whatsapp") ?? "").slice(0, 40));
  const kos = String(formData.get("kos") ?? "").trim().slice(0, 80);
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  const band = String(formData.get("room_band") ?? "");
  const bandLabel = BAND_LABEL[band] ?? "";
  if (!name) return { error: t("Isi nama Anda.", "Enter your name."), field: "c-name" };
  if (!whatsapp) return { error: t("Nomor WhatsApp belum benar.", "That WhatsApp number doesn't look right."), field: "c-whatsapp" };
  if (email && !EMAIL.test(email)) return { error: t("Email belum benar.", "That email doesn't look right."), field: "c-email" };

  const lines = [`Nama: ${name}`, `WhatsApp: https://wa.me/${whatsapp}`, email && `Email: ${email}`, kos && `Kos: ${kos}`, bandLabel && `Jumlah kamar: ${bandLabel}`, "", message].filter((l) => l !== "");
  const failed = await sendEmail([SITE.email], {
    subject: `${signupOpen() ? "Pertanyaan" : "Daftar tunggu"} Kozin: ${name}`,
    text: lines.join("\n"),
    html: `<p><b>Nama:</b> ${esc(name)}<br><b>WhatsApp:</b> <a href="https://wa.me/${whatsapp}">+${whatsapp}</a>${email ? `<br><b>Email:</b> ${esc(email)}` : ""}${kos ? `<br><b>Kos:</b> ${esc(kos)}` : ""}${bandLabel ? `<br><b>Jumlah kamar:</b> ${esc(bandLabel)}` : ""}</p>${message ? `<p style="white-space:pre-wrap">${esc(message)}</p>` : ""}`,
    ...(email ? { replyTo: email } : {}),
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
  // Anonymous count for the plan split: only the answer, no name or number.
  if (bandLabel) await saveRoomBand(band);
  return { ok: true };
}

const BAND_LABEL: Record<string, string> = { "1-10": "1–10", "11-30": "11–30", "30+": "Lebih dari 30", multi: "Lebih dari 1 lokasi" };
const BANDS = Object.keys(BAND_LABEL);

// The optional question on the thank-you screen. Stores only the answer.
export async function saveRoomBand(band: string): Promise<{ ok: boolean }> {
  if (!BANDS.includes(band)) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("waitlist_survey").insert({ room_band: band });
  if (error) console.error("waitlist survey insert failed:", error.message);
  return { ok: !error };
}
