import Link from "next/link";
import Script from "next/script";
import { SITE_URL } from "@/lib/site-url";
import { Suspense } from "react";
import { BusinessContact, LegalLinks } from "@/components/legal-page";
import { Logo } from "@/components/logo";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";

import { DemoHouse, DemoScreens } from "./demo";
import { Features, Pricing, Steps } from "./sections";
import { About, Faq } from "./faq";

// Public intro page. Logged-out visitors see it at "/" (the proxy rewrites
// "/" here); the app itself stays behind /login.
// The only page search engines may index (the app itself stays out).
export const generateMetadata = async () => ({
  ...(await titled("Aplikasi Manajemen Kos", "Kos Management App")),
  description: "Kozin: aplikasi manajemen kos untuk pemilik kos. Kamar, penghuni, sewa, bill gedung, dan pengingat WhatsApp, dari HP maupun komputer.",
  robots: { index: true, follow: true },
  // Same page is shown at kozin.id/ and kozin.id/landing; Google should list kozin.id/.
  alternates: { canonical: `${SITE_URL}/` },
});

export default function LandingPage() {
  return (
    <>
      <Suspense fallback={<main className="flex-1 bg-chrome" />}>
        <Landing />
      </Suspense>
      {/* Cloudflare Web Analytics: visitor counts for this public page only,
          no cookies. Never added to the app pages behind the login. */}
      <Script
        src="https://static.cloudflareinsights.com/beacon.min.js"
        data-cf-beacon='{"token": "9f774d09ba8a48ab9302364de4e33b75"}'
        strategy="afterInteractive"
      />
    </>
  );
}

async function Landing() {
  const lang = await getLang();
  const t = makeT(lang);
  const open = signupOpen();
  const nav = [
    ["#fitur", t("Fitur", "Features")],
    ["#harga", t("Harga", "Pricing")],
    ["#faq", "FAQ"],
    ["#tentang", t("Tentang", "About")],
  ];

  return (
    <LangProvider lang={lang}>
      <header className="sticky top-0 z-30 bg-chrome/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Kozin">
            <Logo tone="light" />
          </Link>
          <nav aria-label={t("Bagian halaman", "Page sections")} className="ml-auto hidden gap-1 md:flex">
            {nav.map(([href, label]) => (
              <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-chrome-ink/85 hover:text-snow">
                {label}
              </a>
            ))}
          </nav>
          <Link
            href="/login"
            className="ml-auto inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-cream ring-1 ring-cream/30 hover:bg-cream/10 md:ml-2"
          >
            {t("Masuk", "Sign in")}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-clip bg-chrome text-cream">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-cream/10 px-3 py-1.5 text-sm font-semibold text-brass-light ring-1 ring-cream/15">
                <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-gold-400" />
                {open ? t("Pendaftaran pemilik kos sudah dibuka", "Sign-up for kos owners is open") : t("Pendaftaran pemilik kos segera dibuka", "Sign-up for kos owners opens soon")}
              </p>
              <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-6xl">
                {t("Kos Anda, rapi dalam satu layar.", "Your kos, tidy on one screen.")}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-chrome-ink/90">
                {t(
                  "Kamar, penghuni, sewa, dan biaya gedung kos Anda tercatat di satu tempat. Tagihan sewa terkirim lewat WhatsApp sekali ketuk. Dari HP atau komputer, tanpa buku catatan.",
                  "Your rooms, tenants, rent and building costs, all in one place. Send rent bills by WhatsApp in one tap. From your phone or computer, no notebook.",
                )}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#lihat" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gold-500 px-6 font-semibold text-on-gold shadow-lg hover:bg-gold-400">
                  {t("Lihat isinya", "See inside")}
                </a>
                <a href={open ? "/daftar" : "#kontak"} className="inline-flex min-h-12 items-center rounded-xl px-6 font-semibold text-cream ring-1 ring-cream/30 hover:bg-cream/10">
                  {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
                </a>
              </div>
              <p className="mt-4 text-sm text-chrome-ink/70">
                {open
                  ? t("Anda atur sendiri lewat menu Kos Saya, langkah demi langkah. Tanpa kartu kredit.", "You set it up yourself in My Kos, step by step. No credit card.")
                  : t("Setelah pendaftaran dibuka, Anda atur sendiri lewat menu Kos Saya, langkah demi langkah. Tanpa kartu kredit.", "Once sign-up opens, you set it up yourself in My Kos, step by step. No credit card.")}
              </p>
            </div>
            <div className="flex justify-center lg:justify-end">
              <DemoHouse />
            </div>
          </div>
        </section>

        <section id="lihat" className="scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center font-display text-3xl font-extrabold sm:text-4xl">
              {t("Semua yang biasanya ada di buku catatan.", "Everything that used to live in a notebook.")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-stone-600">
              {t("Ketuk tiap tampilan untuk melihat isinya.", "Tap each view to see what's inside.")}
            </p>
            <div className="mt-10">
              <DemoScreens />
            </div>
          </div>
        </section>

        <Features t={t} />
        <Steps t={t} open={open} />
        <Pricing t={t} lang={lang} open={open} />
        <Faq t={t} />
        <About t={t} lang={lang} open={open} />
      </main>

      <footer className="bg-chrome px-4 py-8 text-sm text-chrome-ink/80 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <BusinessContact t={t} />
          <p>© 2026 Kozin</p>
          <LegalLinks t={t} />
          <div className="flex gap-2">
            <ThemeSwitch />
            <LangSwitch />
          </div>
        </div>
      </footer>
    </LangProvider>
  );
}
