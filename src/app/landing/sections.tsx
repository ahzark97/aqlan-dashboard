import type { ReactNode } from "react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE, waLink } from "@/lib/site";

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

export function Steps({ t, trial }: { t: T; trial: string }) {
  const steps: [string, string][] = [
    [t("Chat kami di WhatsApp", "Message us on WhatsApp"), t("Ceritakan kos Anda: jumlah kamar, lantai, dan harga sewa.", "Tell us about your kos: rooms, floors and rent prices.")],
    [t("Kami siapkan Kozin Anda", "We set up your Kozin"), t("Kamar, harga, dan rekening transfer diisi bersama. Anda dapat login sendiri.", "Rooms, prices and the transfer account are filled in with you. You get your own login.")],
    [t("Mulai catat dari HP", "Start from your phone"), t("Tambah penghuni, kirim pengingat, tandai lunas. Undang staf kalau perlu.", "Add tenants, send reminders, mark as paid. Invite staff when you need to.")],
  ];
  return (
    <section className="px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Mulai dalam tiga langkah.", "Start in three steps.")}</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative rounded-2xl bg-white p-6 ring-1 ring-stone-200">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-on-gold">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
            </li>
          ))}
        </ol>
        <a href={trial} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-brand px-6 font-semibold text-cream hover:bg-brand-hover">
          {t("Mulai langkah pertama", "Take the first step")}
        </a>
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
          {t(`Semua paket berbayar bisa dicoba gratis ${SITE.trialDays} hari.`, `Every paid plan can be tried free for ${SITE.trialDays} days.`)}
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
                href={waLink(t(`Halo ${SITE.founder}, saya tertarik paket ${p.name} Kozin.`, `Hi ${SITE.founder}, I'm interested in the Kozin ${p.name} plan.`))}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  "mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " +
                  (p.featured ? "bg-gold-500 text-on-gold hover:bg-gold-400" : "bg-white text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400")
                }
              >
                {p.price === 0 ? t("Mulai gratis", "Start free") : t(`Coba ${p.name} ${SITE.trialDays} hari`, `Try ${p.name} for ${SITE.trialDays} days`)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
