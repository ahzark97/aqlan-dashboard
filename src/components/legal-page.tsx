import Link from "next/link";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { SiteFooter } from "@/components/site-footer";
import type { Lang, T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// One heading with paragraphs (strings) and bullet lists (string arrays).
// id: for links straight to it.
export type LegalSection = { id?: string; title: string; body: (string | string[])[] };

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
      <ScrollToHash />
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
          <h1 className="text-3xl sm:text-4xl text-stone-900">{title}</h1>
          <p className="mt-2 text-sm text-stone-500">{t(`Versi ${updated}`, `Version of ${updated}`)}</p>
          {!SITE.legal.final && (
            <p role="note" className="mt-5 rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-700 ring-1 ring-gold-100">
              {t("Draf. Belum berlaku sampai ditinjau dan disahkan.", "Draft. Not in force until it has been reviewed and approved.")}
            </p>
          )}
          <p className="mt-6 text-lg leading-relaxed text-stone-700">{intro}</p>
          {sections.map((s, i) => (
            <section key={s.title} id={s.id} className="mt-9 scroll-mt-6">
              <h2 className="text-lg text-stone-900">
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
      <SiteFooter t={t} />
    </LangProvider>
  );
}
