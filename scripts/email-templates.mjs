// The emails Supabase sends itself (sign-up, new password), in the same frame
// as the app's (src/lib/email-look.ts). Writes supabase/templates/*.html:
//   node scripts/email-templates.mjs
// They aren't applied by themselves: paste them in Supabase (docs/SETUP.md).
import { writeFileSync } from "node:fs";
import { ASK, P, kozinMail } from "../src/lib/email-look.ts";

const copy = (link) => `Tombolnya tidak jalan? Salin alamat ini ke browser:<br><a href="${link}" style="color:#0e4b50;word-break:break-all">${link.replace(/&/g, "&amp;")}</a>`;
// The one-time token itself, so the link also works on another device.
const confirm = "{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email";
const reset = "{{ .SiteURL }}/login/konfirmasi?token_hash={{ .TokenHash }}&type=recovery&next=/login/atur-sandi";

export const TEMPLATES = {
  "confirm-email": kozinMail({
    pic: "door",
    title: "Satu langkah lagi",
    preview: "Ketuk tombolnya untuk melanjutkan pendaftaran Anda.",
    body: P("Ketuk tombol ini untuk mengonfirmasi email Anda. Setelah itu Anda langsung lanjut di Kozin."),
    button: { label: "Konfirmasi email saya", href: confirm },
    under: copy(confirm),
    foot: `Tidak merasa mendaftar di Kozin? Abaikan saja email ini, akunnya tidak akan aktif.<br>${ASK}`,
  }),
  "reset-password": kozinMail({
    pic: "key",
    title: "Buat kata sandi baru",
    preview: "Ketuk tombolnya untuk memilih kata sandi baru.",
    body: P("Ada permintaan untuk mengganti kata sandi akun Kozin Anda. Ketuk tombol ini untuk memilih yang baru."),
    button: { label: "Buat kata sandi baru", href: reset },
    under: copy(reset),
    foot: `Bukan Anda yang meminta? Abaikan saja email ini, kata sandi Anda tidak berubah.<br>${ASK}`,
  }),
};

if (process.argv[1]?.endsWith("email-templates.mjs")) for (const [name, html] of Object.entries(TEMPLATES)) writeFileSync(new URL(`../supabase/templates/${name}.html`, import.meta.url), html);
