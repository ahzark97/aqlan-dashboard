import "server-only";
import { sendEmail } from "@/lib/alerts";
import { P, kozinMail } from "@/lib/email-look";
import { SITE_URL } from "@/lib/site-url";

type T = (id: string, en: string) => string;

export function passwordMail(t: T, at: Date, home: string) {
  const when = new Intl.DateTimeFormat(t("id-ID", "en-GB"), { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(at) + " WIB";
  const link = `${home}/login/lupa`;
  const subject = t("Kata sandi Kozin Anda diubah", "Your Kozin password was changed");
  const what = t(`Kata sandi akun Kozin Anda diubah pada ${when}. Perangkat lain dikeluarkan.`, `The password of your Kozin account was changed on ${when}. Other devices are signed out.`);
  const you = t("Kalau ini Anda, tidak perlu melakukan apa-apa.", "If this was you, there is nothing to do.");
  const notYou = t("Bukan Anda? Segera buat kata sandi baru:", "Wasn't you? Set a new password right away:");
  const button = t("Buat kata sandi baru", "Set a new password");
  return {
    subject,
    text: [what, "", you, "", `${notYou} ${link}`].join("\n"),
    html: kozinMail({
      lang: t("id", "en"),
      pic: "key",
      title: subject,
      preview: what,
      body: P(what) + P(you) + P(`<b>${notYou}</b>`),
      button: { label: button, href: link },
      foot: t("Email keamanan, selalu dikirim saat kata sandi berubah.", "A security email, always sent when a password changes."),
    }),
  };
}

// Tells the account's own address. The password is already saved by now, so a
// failed or slow email is only logged and never holds the person up.
export async function tellPasswordChanged(email: string, t: T): Promise<void> {
  if (!email || !process.env.RESEND_API_KEY) return;
  const slow = new Promise<string>((done) => setTimeout(() => done("timed out"), 5000));
  const problem = await Promise.race([sendEmail([email], passwordMail(t, new Date(), process.env.APP_URL?.replace(/\/+$/, "") || SITE_URL)), slow]).catch((e: unknown) => String(e));
  if (problem) console.error("password email", problem);
}
