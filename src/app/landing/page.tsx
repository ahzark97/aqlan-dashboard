import Link from "next/link";
import Script from "next/script";
import { SITE_URL } from "@/lib/site-url";
import { Suspense } from "react";
import { MovingStreet } from "@/components/moving-street";
import { SiteFooter } from "@/components/site-footer";
import { Logo } from "@/components/logo";
import { LangProvider } from "@/components/lang-provider";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";

import { DemoHouse, DemoScreens } from "./demo";
import { SECTION, SectionHead } from "./section-head";
import { FloatingNotes, Glow } from "./decor";
import { WindingRoad } from "./road";
import { NightSky, ShootingStars } from "@/components/motion";
import { Features, Pricing, Steps } from "./sections";
import { About, Faq } from "./faq";

// Public intro page. Logged-out visitors see it at "/" (the proxy rewrites
// "/" here); the app itself stays behind /login.
// The only page search engines may index (the app itself stays out).
export const generateMetadata = async () => ({
  ...(await titled("Aplikasi Manajemen Kos", "Kos Management App")),
  description: "Aplikasi manajemen kos untuk pemilik kos. Lihat siapa yang belum bayar, kamar yang kosong, dan untung tiap bulan. Tagihan siap dikirim lewat WhatsApp.",
  robots: { index: true, follow: true },
  // Same page is shown at kozin.id/ and kozin.id/landing; Google should list kozin.id/.
  alternates: { canonical: `${SITE_URL}/` },
});

export default function LandingPage() {
  return (
    <>
      <Suspense fallback={<main className="flex-1 bg-page" />}>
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
      <header className="sticky top-0 z-30 border-b border-air-ink/10 bg-air-bar/95 px-4 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center gap-4 py-3">
          <Link href="/" aria-label="Kozin">
            <Logo tone="auto" />
          </Link>
          <nav aria-label={t("Bagian halaman", "Page sections")} className="ml-auto hidden gap-1 md:flex">
            {nav.map(([href, label]) => (
              <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-air-soft hover:text-air-ink">
                {label}
              </a>
            ))}
          </nav>
          <Link
            href="/login"
            className="ml-auto inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-air-ink ring-1 ring-air-ink/30 hover:bg-air-ink/10 md:ml-2"
          >
            {t("Masuk", "Sign in")}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-clip bg-linear-to-b from-sky-top to-page px-4 pb-16 pt-10 text-air-ink sm:px-6 lg:py-14">
          <NightSky />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-air-ink/10 px-3 py-1.5 text-sm font-semibold text-air-gold ring-1 ring-air-ink/15">
                <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-gold-400" />
                {open ? t("Pendaftaran sudah dibuka", "Sign-up is open") : t("Pendaftaran segera dibuka", "Sign-up opens soon")}
              </p>
              <h1 className="text-[2.6rem] leading-[1.05] tracking-[-0.02em] sm:text-6xl">
                {t("Kelola kos tanpa buku catatan.", "Run your kos without the notebook.")}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-air-soft">
                {t(
                  "Lihat siapa yang belum bayar, kamar mana yang kosong, dan berapa untung bulan ini. Tagihannya tinggal Anda kirim lewat WhatsApp.",
                  "See who hasn't paid, which rooms are empty and what you made this month. The bills are ready for you to send on WhatsApp.",
                )}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#lihat" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gold-500 px-6 font-semibold text-on-gold shadow-lg sm:w-auto hover:bg-gold-400">
                  {t("Lihat demonya", "See the demo")}
                </a>
                <a href={open ? "/daftar" : "#kontak"} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold text-air-ink ring-1 sm:w-auto ring-air-ink/30 hover:bg-air-ink/10">
                  {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
                </a>
              </div>
              <p className="mt-4 text-sm text-air-soft/85">
                {open
                  ? t("Gratis sampai 10 kamar. Tanpa kartu kredit.", "Free up to 10 rooms. No credit card.")
                  : t("Gratis sampai 10 kamar. Bisa dari HP atau komputer.", "Free up to 10 rooms. Works on your phone or computer.")}
              </p>
            </div>
            <div className="flex justify-center lg:justify-end">
              <DemoHouse />
            </div>
          </div>
        </section>

        {/* One surface for everything in between, slowly turning to dusk. */}
        <div className="relative isolate bg-linear-to-b from-page to-dusk">
        <WindingRoad />
        <ShootingStars />
        <section id="lihat" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <SectionHead title={t("Semua urusan kos, satu tempat.", "Everything about your kos, in one place.")}>
              {t("Ketuk tab di bawah untuk melihat-lihat.", "Tap the tabs below to look around.")}
            </SectionHead>
            <div className="relative isolate">
              <Glow />
              <DemoScreens />
              <FloatingNotes t={t} />
            </div>
          </div>
        </section>

        <Features t={t} />
        <Steps t={t} open={open} />
        <Pricing t={t} lang={lang} open={open} />
        <Faq t={t} />
        <About t={t} lang={lang} open={open} />
        <MovingStreet />
        </div>
      </main>

      <SiteFooter t={t} home="" />
    </LangProvider>
  );
}
