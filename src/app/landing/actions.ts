"use server";

import { sendEmail } from "@/lib/alerts";
import { esc, facts, kozinMail } from "@/lib/email-look";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { normalizeWhatsapp } from "@/lib/phone";
import { signupOpen } from "@/lib/signup";
import { SITE } from "@/lib/site";

export type ContactState = { ok?: boolean; error?: string; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The landing page's waitlist form: one email to the founder, with the
// visitor's address as reply-to and, if given, a link to their WhatsApp. The
// waitlist itself is also saved, for launch news. Public, so it validates everything and
// drops bots that fill the hidden "website" field.
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const { t } = await getT(false);
  if (String(formData.get("website") ?? "")) return { ok: true }; // bot
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  // The question form has one field for either; the waitlist needs the email.
  const contact = String(formData.get("contact") ?? "").trim().slice(0, 120);
  const one = formData.has("contact");
  const email = one ? (contact.includes("@") ? contact : "") : String(formData.get("email") ?? "").trim().slice(0, 120);
  const phone = one ? (contact.includes("@") ? "" : contact) : String(formData.get("whatsapp") ?? "").trim().slice(0, 40);
  const whatsapp = normalizeWhatsapp(phone);
  const kos = String(formData.get("kos") ?? "").trim().slice(0, 80);
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  const band = String(formData.get("room_band") ?? "");
  const bandLabel = BAND_LABEL[band] ?? "";
  if (!name) return { error: t("Isi nama Anda.", "Enter your name."), field: "c-name" };
  if (one && !EMAIL.test(email) && !whatsapp) return { error: t("Isi email atau nomor WhatsApp yang benar, supaya bisa kami balas.", "Enter a valid email or WhatsApp number, so we can reply."), field: "c-contact" };
  if (one && message.length < 5) return { error: t("Tulis pertanyaan Anda.", "Write your question."), field: "c-message" };
  if (!one && !EMAIL.test(email)) return { error: t("Email belum benar.", "That email doesn't look right."), field: "c-email" };
  if (!one && phone && !whatsapp) return { error: t("Nomor WhatsApp belum benar.", "That WhatsApp number doesn't look right."), field: "c-whatsapp" };

  const saved = !signupOpen() && Boolean(email) && (await saveToWaitlist({ email, name, whatsapp, kos, band: bandLabel ? band : "" }));

  const lines = [`Nama: ${name}`, email && `Email: ${email}`, whatsapp && `WhatsApp: https://wa.me/${whatsapp}`, kos && `Kos: ${kos}`, bandLabel && `Jumlah kamar: ${bandLabel}`, "", message].filter(Boolean);
  const failed = await sendEmail([SITE.email], {
    subject: `${signupOpen() ? "Pertanyaan" : "Daftar tunggu"} Kozin: ${name}`,
    text: lines.join("\n"),
    html: kozinMail({
      pic: "mail",
      title: signupOpen() ? "Ada pertanyaan baru" : "Pendaftar daftar tunggu",
      preview: esc(message || `${name}, ${email || phone}`),
      body:
        facts([
          ["Nama", esc(name)],
          ...(email ? ([["Email", esc(email)]] as [string, string][]) : []),
          ...(whatsapp ? ([["WhatsApp", `<a href="https://wa.me/${whatsapp}" style="color:#0e4b50">+${whatsapp}</a>`]] as [string, string][]) : []),
          ...(kos ? ([["Properti", esc(kos)]] as [string, string][]) : []),
          ...(bandLabel ? ([["Jumlah kamar atau rumah", esc(bandLabel)]] as [string, string][]) : []),
        ]) + (message ? `<p style="margin:16px 0 0;padding:14px 16px;background:#f6f0e5;border-radius:14px;font-size:16px;line-height:25px;text-align:left;white-space:pre-wrap">${esc(message)}</p>` : ""),
      foot: email ? "Dari formulir di kozin.id. Balas email ini untuk menjawab langsung." : "Dari formulir di kozin.id. Balas lewat WhatsApp di atas.",
    }),
    ...(email ? { replyTo: email } : {}),
  });
  if (failed) {
    console.error("contact form email failed:", failed);
    // On the list and nothing asked: that's all they came for.
    if (!saved || message) return {
      error: t(
        `Pesan belum bisa terkirim. Kirim langsung ke ${SITE.email} ya.`,
        `The message couldn't be sent. Please email ${SITE.email} directly.`,
      ),
    };
  }
  // Anonymous count for the plan split: only the answer, no name or contact details.
  if (bandLabel) await saveRoomBand(band);
  return { ok: true };
}

// Until migration 0064 is in the database this fails, and the email is the
// only record, as before.
async function saveToWaitlist(p: { email: string; name: string; whatsapp: string | null; kos: string; band: string }): Promise<boolean> {
  const secret = process.env.ALERT_SECRET;
  if (!secret) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("waitlist_join", { p_secret: secret, p_email: p.email, p_name: p.name, p_whatsapp: p.whatsapp, p_kos: p.kos, p_room_band: p.band });
  if (error) console.error("waitlist save failed:", error.message);
  return !error;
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
