import Link from "next/link";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";
import type { Lang, T } from "@/lib/i18n-shared";
import { SITE, waLink } from "@/lib/site";

// One heading with paragraphs (strings) and bullet lists (string arrays).
export type LegalSection = { title: string; body: (string | string[])[] };

// Shared look of the public privacy policy and terms.
export function LegalPage({ lang, t, title, intro, sections }: { lang: Lang; t: T; title: string; intro: string; sections: LegalSection[] }) {
  const updated = new Date(SITE.legal.updated + "T00:00:00Z").toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <LangProvider lang={lang}>
      <header className="bg-chrome">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Kozin">
            <Logo tone="light" />
          </Link>
          <LangSwitch />
        </div>
      </header>
      <main className="flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <article className="mx-auto max-w-3xl">
          <h1 className="font-display text-3xl font-extrabold text-stone-900 sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-stone-500">{t(`Versi ${updated}`, `Version of ${updated}`)}</p>
          {!SITE.legal.final && (
            <p role="note" className="mt-5 rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-700 ring-1 ring-gold-100">
              {t("Draf. Belum berlaku sampai ditinjau dan disahkan.", "Draft. Not in force until it has been reviewed and approved.")}
            </p>
          )}
          <p className="mt-6 text-lg leading-relaxed text-stone-700">{intro}</p>
          {sections.map((s, i) => (
            <section key={s.title} className="mt-9">
              <h2 className="text-xl font-bold text-stone-900">
                {i + 1}. {s.title}
              </h2>
              {s.body.map((b, j) =>
                typeof b === "string" ? (
                  <p key={j} className="mt-3 leading-relaxed text-stone-700">
                    {b}
                  </p>
                ) : (
                  <ul key={j} className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-stone-700">
                    {b.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </article>
      </main>
      <footer className="bg-chrome px-4 py-6 text-sm text-chrome-ink/80 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4">
          <BusinessContact t={t} />
          <LegalLinks t={t} />
          <ThemeSwitch />
        </div>
      </footer>
    </LangProvider>
  );
}

export function LegalLinks({ t }: { t: T }) {
  const link = "inline-flex min-h-11 items-center font-semibold hover:underline";
  return (
    <nav aria-label={t("Halaman hukum", "Legal pages")} className="flex flex-wrap gap-x-5">
      <Link href="/privasi" className={link}>
        {t("Kebijakan privasi", "Privacy policy")}
      </Link>
      <Link href="/ketentuan" className={link}>
        {t("Ketentuan layanan", "Terms of service")}
      </Link>
      <Link href="/pengembalian-dana" className={link}>
        {t("Pengembalian dana", "Refund policy")}
      </Link>
    </nav>
  );
}

// Who runs Kozin and how to reach them, at the bottom of every public page.
export function BusinessContact({ t }: { t: T }) {
  const link = "inline-flex min-h-11 items-center font-semibold hover:underline";
  return (
    <address className="w-full not-italic">
      <p>
        {t("Kozin, aplikasi manajemen kos. Dikelola oleh ", "Kozin, a kos management app. Run by ")}
        {SITE.legal.name || SITE.founder}.
      </p>
      {SITE.legal.address && <p className="mt-1">{SITE.legal.address}</p>}
      {(SITE.legal.nib || SITE.legal.pse) && (
        <p className="mt-1">{[SITE.legal.nib && `NIB ${SITE.legal.nib}`, SITE.legal.pse && `PSE ${SITE.legal.pse}`].filter(Boolean).join(", ")}</p>
      )}
      <p className="flex flex-wrap gap-x-5">
        <a href={`mailto:${SITE.email}`} className={link}>
          {SITE.email}
        </a>
        <a href={waLink(t("Halo, saya mau tanya soal Kozin.", "Hi, I have a question about Kozin."))} target="_blank" rel="noopener noreferrer" className={link}>
          WhatsApp {SITE.whatsappText}
        </a>
      </p>
      <p className="mt-3">
        {t(
          "Pengaduan konsumen: Direktorat Jenderal Perlindungan Konsumen dan Tertib Niaga, Kementerian Perdagangan RI",
          "Consumer complaints: Directorate General of Consumer Protection and Trade Compliance, Indonesian Ministry of Trade",
        )}
      </p>
      <p className="flex flex-wrap gap-x-5">
        <a href={`https://wa.me/${SITE.consumerDesk.whatsapp}`} target="_blank" rel="noopener noreferrer" className={link}>
          WhatsApp {SITE.consumerDesk.whatsappText}
        </a>
        <a href={`mailto:${SITE.consumerDesk.email}`} className={link + " break-all"}>
          {SITE.consumerDesk.email}
        </a>
      </p>
    </address>
  );
}
