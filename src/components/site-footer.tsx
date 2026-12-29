import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";
import type { T } from "@/lib/i18n-shared";
import { GUIDES } from "@/lib/guides";
import { SITE, waLink } from "@/lib/site";
import { SocialLinks } from "./social-links";

// The footer of every public page. home: where the landing page's sections
// are, "" on the landing page itself. Who runs Kozin, where, and how to
// complain must stay here (docs/LEGAL-REVIEW.md).
export function SiteFooter({ t, home = "/landing" }: { t: T; home?: string }) {
  const { legal } = SITE;
  const link = "inline-flex min-h-11 items-center gap-2.5 text-chrome-ink/85 hover:text-snow hover:underline md:min-h-9";
  const groups: [string, [string, string][]][] = [
    [t("Jelajahi", "Explore"), [
      [`${home}#lihat`, "Demo"],
      [`${home}#fitur`, t("Fitur", "Features")],
      [`${home}#harga`, t("Harga", "Pricing")],
      [`${home}#faq`, "FAQ"],
      ...(SITE.deck ? ([[SITE.deck, "Pitch deck (PDF)"]] as [string, string][]) : []),
      ["/login", t("Masuk", "Sign in")],
    ]],
    [t("Alat gratis", "Free tools"), GUIDES.map((g): [string, string] => [g.href, t(g.id, g.en)])],
    [t("Aturan", "Policies"), [
      ["/privasi", t("Privasi", "Privacy")],
      ["/ketentuan", t("Ketentuan", "Terms")],
      ["/pengembalian-dana", t("Pengembalian dana", "Refunds")],
      ["/kebijakan-editorial", t("Kebijakan editorial", "Editorial policy")],
    ]],
  ];
  const title = "font-display font-bold text-cream";
  return (
    <footer className="foot-wash bg-chrome px-4 pb-8 pt-12 text-sm text-chrome-ink/80 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-[1.6fr_0.8fr_1.2fr_1fr_1.3fr]">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <Logo tone="light" />
            <p className="mt-5 max-w-xs font-display text-xl font-bold leading-snug text-cream">
              {t("Tagihan kos siap otomatis. Anda tetap cozy.", "Rent bills make themselves. You stay cozy.")}
            </p>
            <p className="mt-2 max-w-xs leading-relaxed max-md:hidden">
              {t("Kozin mencatat kamar, sewa, dan biaya kost Anda, lalu menghitung untungnya di paket Pro. Dibuat pemilik kos di Jakarta.", "Kozin keeps track of your kos's rooms, rent and costs, then works out the profit on the Pro plan. Made by a kos owner in Jakarta.")}
            </p>
            <div className="mt-5 flex gap-2">
              <ThemeSwitch />
              <LangSwitch />
            </div>
            <SocialLinks t={t} />
          </div>
          {groups.map(([name, links]) => (
            <nav key={name} aria-label={name}>
              <p className={title}>{name}</p>
              <ul className="mt-1.5">
                {links.map(([href, label]) => (
                  <li key={href}>
                    {href === SITE.deck ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={link}>{label}</a>
                    ) : (
                      <Link href={href} className={link}>{label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <address className="not-italic">
            <p className={title}>{t("Hubungi kami", "Contact us")}</p>
            <ul className="mt-1.5">
              <li>
                <a href={waLink(t("Halo, saya mau tanya soal Kozin.", "Hi, I have a question about Kozin."))} target="_blank" rel="noopener noreferrer" className={link}>
                  <MessageCircle className="h-4 w-4 shrink-0 text-brass-light" aria-hidden="true" />
                  <span className="sr-only">WhatsApp</span>
                  <span className="whitespace-nowrap">{SITE.whatsappText}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${SITE.email}`} className={link}>
                  <Mail className="h-4 w-4 shrink-0 text-brass-light" aria-hidden="true" />
                  {SITE.email}
                </a>
              </li>
              <li>
                <Link href="/ketentuan#pengaduan" className={link}>{t("Ajukan pengaduan", "Make a complaint")}</Link>
              </li>
            </ul>
          </address>
        </div>
        <div className="mt-8 flex flex-col gap-1 border-t border-cream/15 pt-6 text-xs text-chrome-ink/70 sm:flex-row sm:justify-between sm:gap-6">
          <p>© 2026 Kozin</p>
          <p>
            {t("Dikelola oleh ", "Run by ")}
            {[legal.name || SITE.founder, legal.address, legal.nib && `NIB ${legal.nib}`, legal.pse && `PSE ${legal.pse}`].filter(Boolean).join(", ")}
          </p>
        </div>
      </div>
    </footer>
  );
}
