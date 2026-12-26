import "server-only";
import { sendEmail } from "@/lib/alerts";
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
    html: `<!doctype html><html><body style="margin:0;background:#f6f0e5;font-family:Arial,sans-serif;color:#1c1917"><div style="max-width:480px;margin:0 auto;padding:24px 16px">
  <h1 style="margin:0 0 12px;font-size:20px;color:#0e4b50">${subject}</h1>
  <div style="background:#fff;border-radius:16px;padding:16px;font-size:14px;line-height:1.5"><p style="margin:0 0 12px">${what}</p><p style="margin:0 0 12px">${you}</p><p style="margin:0 0 12px"><b>${notYou}</b></p>
  <a href="${link}" style="display:inline-block;background:#0e4b50;color:#f6f0e5;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:700">${button}</a></div>
</div></body></html>`,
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
