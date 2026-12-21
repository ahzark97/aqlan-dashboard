import type { ReactNode } from "react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";

const ICONS: Record<string, ReactNode> = {
  map: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M9 14h2v2H9zM13 14h2v2h-2z" /></>,
  wa: <><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12Z" /><path d="M8.5 10.5h7M8.5 13.5h4" /></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  staff: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="m16 11 2 2 4-4" /></>,
  bill: <><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
};
const TONES = [
  "bg-cat-online text-cat-online-ink",
  "bg-cat-pay text-cat-pay-ink",
  "bg-cat-net text-cat-net-ink",
  "bg-cat-water text-cat-water-ink",
  "bg-cat-power text-cat-power-ink",
  "bg-cat-other text-cat-other-ink",
];

export function Features({ t }: { t: T }) {
  const items: [string, string, string][] = [
    ["map", t("Peta kamar", "Room map"), t("Kos digambar seperti rumahnya: kamar terisi, kosong, dipesan, atau sedang diperbaiki terlihat sekilas.", "Your kos drawn as a house: occupied, empty, booked or under repair at a glance.")],
    ["wa", t("Tagihan dan pengingat WhatsApp", "Bills and WhatsApp reminders"), t("Tagihan sewa dibuat tiap bulan. Pesan pengingat lengkap dengan nominal dan rekening, tinggal kirim.", "Rent bills are made every month. Reminders with the amount and bank account are ready to send.")],
    ["lock", t("Dokumen penghuni aman", "Tenant documents kept safe"), t("KTP, KK, dan untuk pasutri buku nikah serta KTP suami. Hanya pemilik yang bisa membukanya.", "KTP, family card, and for couples the marriage book and husband's KTP. Only owners can open them.")],
    ["staff", t("Staf tanpa melihat uang", "Staff without the money"), t("Penjaga dan petugas kebersihan bisa membantu, sementara angka keuangan tetap tersembunyi.", "Caretakers and cleaners can help while the money figures stay hidden.")],
    ["bill", t("Bill gedung dan token listrik", "Building bills and power tokens"), t("Listrik, air, internet, gaji penjaga, sampai tagihan tahunan. Nomor meter tiap kamar siap disalin.", "Power, water, internet, caretaker's pay and yearly bills. Each room's meter number ready to copy.")],
    ["chart", t("Laporan keuangan", "Financial report"), t("Pemasukan dan pengeluaran tiap bulan, bisa diunduh sebagai CSV untuk pembukuan.", "Income and spending each month, downloadable as CSV for your books.")],
  ];
  return (
    <section id="fitur" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">
          {t("Dibuat untuk cara kos dikelola di Indonesia.", "Made for how a kos is run in Indonesia.")}
        </h2>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([icon, title, body], i) => (
            <li key={title} className="rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200 transition-transform hover:-translate-y-1">
              <span className={"inline-flex h-12 w-12 items-center justify-center rounded-xl " + TONES[i]}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {ICONS[icon]}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const basicTrial = PLANS.find((p) => p.id === "basic")?.trialDays ?? 0;

export function Steps({ t }: { t: T }) {
  const steps: [string, string][] = [
    [t("Daftar dengan email", "Sign up with your email"), t(`Buat akun pemilik dalam satu menit. Mulai dari Free, atau coba Basic gratis ${basicTrial} hari.`, `Create an owner account in a minute. Start on Free, or try Basic free for ${basicTrial} days.`)],
    [t("Ikuti panduan setup", "Follow the setup guide"), t("Tambah kamar per lantai, atur harga sewa, isi rekening transfer, lalu undang staf.", "Add rooms floor by floor, set rent prices, enter the transfer account, then invite staff.")],
    [t("Mulai catat, dari HP atau laptop", "Start recording, on phone or laptop"), t("Tambah penghuni, kirim pengingat WhatsApp, tandai lunas.", "Add tenants, send WhatsApp reminders, mark as paid.")],
  ];
  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Siapkan sendiri dalam tiga langkah.", "Set it up yourself in three steps.")}</h2>
        <p className="mt-3 max-w-2xl text-stone-600">
          {t("Tidak perlu konsultasi atau menunggu dibantu. Panduan setup menuntun Anda dari kamar pertama.", "No consultation and no waiting for help. The setup guide walks you through from the first room.")}
        </p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative rounded-2xl bg-white p-6 ring-1 ring-stone-200">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-on-gold">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 inline-flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-gold-50 px-3 py-1.5 text-sm font-semibold text-gold-700 ring-1 ring-gold-100">{t("Pendaftaran segera dibuka", "Sign-up opens soon")}</span>
          <a href="#kontak" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover">
            {t("Kabari saya saat dibuka", "Tell me when it opens")}
          </a>
        </p>
      </div>
    </section>
  );
}

export function Pricing({ t, lang }: { t: T; lang: Lang }) {
  return (
    <section id="harga" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Harga yang tumbuh bersama kos Anda.", "Pricing that grows with your kos.")}</h2>
        <p className="mt-3 max-w-2xl text-stone-600">
          {t(
            PLANS.filter((p) => p.trialDays).map((p) => `${p.name} bisa dicoba gratis ${p.trialDays} hari`).join(", ") + ". Tanpa kartu kredit.",
            PLANS.filter((p) => p.trialDays).map((p) => `${p.name} can be tried free for ${p.trialDays} days`).join(", ") + ". No credit card.",
          )}
        </p>
        <ul className="mt-10 grid items-start gap-5 lg:grid-cols-3">
          {PLANS.map((p) => (
            <li key={p.id} className={"relative rounded-2xl p-6 " + (p.featured ? "bg-chrome text-cream shadow-2xl lg:-mt-4 lg:pb-10" : "bg-stone-50 ring-1 ring-stone-200")}>
              {p.featured && (
                <span className="absolute -top-3 right-6 rounded-full bg-gold-500 px-3 py-1 text-xs font-bold text-on-gold">{t("Paling lengkap", "Most complete")}</span>
              )}
              <h3 className="font-display text-2xl font-extrabold">{p.name}</h3>
              <p className={"mt-1 text-sm " + (p.featured ? "text-chrome-ink/80" : "text-stone-600")}>{lang === "en" ? p.forEn : p.forId}</p>
              <p className="mt-5 font-display text-3xl font-extrabold tabular-nums">
                {p.price === 0 ? t("Gratis", "Free") : p.price ? `Rp${p.price.toLocaleString("id-ID")}` : t("Tanya harga", "Ask for price")}
                {p.price ? <span className="text-base font-semibold opacity-70"> /{t("bulan", "month")}</span> : null}
              </p>
              {p.price && p.yearly ? (
                <p className={"mt-1 text-sm " + (p.featured ? "text-chrome-ink/80" : "text-stone-600")}>
                  {t("atau", "or")} <span className="font-semibold tabular-nums">Rp{p.yearly.toLocaleString("id-ID")}</span> /{t("tahun", "year")}
                  {p.price * 12 > p.yearly && (
                    <span className={"ml-2 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold " + (p.featured ? "bg-gold-500 text-on-gold" : "bg-emerald-100 text-emerald-800")}>
                      {t(`hemat ${Math.round((p.price * 12 - p.yearly) / p.price)} bulan`, `${Math.round((p.price * 12 - p.yearly) / p.price)} months free`)}
                    </span>
                  )}
                </p>
              ) : null}
              {p.trialDays ? (
                <p className={"mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-bold " + (p.featured ? "bg-white/10 text-cream" : "bg-emerald-100 text-emerald-800")}>
                  {t(`Coba gratis ${p.trialDays} hari`, `${p.trialDays}-day free trial`)}
                </p>
              ) : null}
              <ul className="mt-5 space-y-2.5">
                {(lang === "en" ? p.featuresEn : p.featuresId).map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <svg viewBox="0 0 24 24" className={"mt-0.5 h-5 w-5 shrink-0 " + (p.featured ? "text-gold-400" : "text-emerald-700")} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <a
                href="#kontak"
                className={
                  "mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " +
                  (p.featured ? "bg-gold-500 text-on-gold hover:bg-gold-400" : "bg-white text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400")
                }
              >
                {t("Segera hadir · kabari saya", "Coming soon · notify me")}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
