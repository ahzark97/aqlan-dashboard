import type { Lang, T } from "@/lib/i18n-shared";
import { SITE, waLink } from "@/lib/site";

// Answers describe what Kozin does today. Keep them true when features change.
export function Faq({ t }: { t: T }) {
  const qa: [string, string][] = [
    [
      t("Apakah data penghuni aman, dan siapa yang bisa melihat foto KTP?", "Is my tenants' data safe, and who can see the KTP photos?"),
      t(
        "Foto KTP, KK, dan buku nikah disimpan di penyimpanan privat, tidak bisa dibuka lewat tautan publik. Hanya akun pemilik yang bisa membukanya, dan tautan untuk melihatnya kedaluwarsa dalam 5 menit. Setiap kos hanya bisa melihat datanya sendiri.",
        "KTP, family card and marriage book photos sit in private storage, never behind a public link. Only owner accounts can open them, and each viewing link expires after 5 minutes. Each kos only ever sees its own data.",
      ),
    ],
    [
      t("Apakah bisa dipakai di HP?", "Does it work on a phone?"),
      t(
        "Bisa. Kozin dirancang untuk HP Android lebih dulu, lalu komputer. Cukup buka di browser, tidak perlu pasang aplikasi.",
        "Yes. Kozin is designed for Android phones first, then computers. It opens in the browser, with nothing to install.",
      ),
    ],
    [
      t("Apakah staf bisa memakainya tanpa melihat uang?", "Can my staff use it without seeing the money?"),
      t(
        "Bisa. Akun staf melihat kamar, penghuni, dan fasilitas untuk bekerja, tetapi angka keuangan disembunyikan dan halaman tagihan hanya untuk pemilik.",
        "Yes. Staff accounts see rooms, tenants and facilities to do their work, but money figures are hidden and the billing pages are owner-only.",
      ),
    ],
    [
      t("Apakah data saya bisa diekspor atau dihapus?", "Can I export or delete my data?"),
      t(
        "Laporan keuangan bisa diunduh sebagai CSV kapan saja dari halaman Laporan. Untuk salinan semua data atau penghapusan akun, hubungi kami lewat WhatsApp atau email dan kami bantu.",
        "The financial report downloads as CSV any time from the Report page. For a copy of all your data or to delete your account, contact us by WhatsApp or email and we'll handle it.",
      ),
    ],
    [
      t("Apakah ada masa coba gratis?", "Is there a free trial?"),
      t(
        `Ada. Paket Basic dan Pro bisa dicoba gratis ${SITE.trialDays} hari, tanpa kartu kredit. Paket Free bisa dipakai seterusnya.`,
        `Yes. Basic and Pro can be tried free for ${SITE.trialDays} days, with no credit card. The Free plan has no time limit.`,
      ),
    ],
    [
      t("Apakah bisa untuk penghuni pasutri dan dokumennya?", "Does it handle couples and their documents?"),
      t(
        "Bisa. Kamar pasutri mencatat dua penghuni, dan Kozin meminta buku nikah serta KTP suami sebelum masuk, sesuai aturan kos yang umum.",
        "Yes. A couple's room records both people, and Kozin asks for the marriage book and the husband's KTP before move-in, as most kos require.",
      ),
    ],
    [
      t("Apa yang terjadi kalau saya berhenti berlangganan?", "What happens if I stop paying?"),
      t(
        "Akun Anda menjadi hanya-baca: semua data tetap bisa dilihat, tetapi tidak bisa menambah atau mengubah apa pun sampai Anda berlangganan lagi. Data tidak hilang.",
        "Your account becomes read-only: you can still see all your data, but you can't add or change anything until you subscribe again. Nothing is lost.",
      ),
    ],
  ];
  return (
    <section id="faq" className="scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Pertanyaan yang sering ditanyakan", "Frequently asked questions")}</h2>
        <div className="mt-8 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
          {qa.map(([q, a], i) => (
            <details key={q} className="group px-5" open={i === 0}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold">
                {q}
                <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-lg transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-5 leading-relaxed text-stone-600">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function About({ t, lang }: { t: T; lang: Lang }) {
  const about =
    (lang === "en" ? SITE.aboutEn : SITE.aboutId) ||
    t(
      `${SITE.founder} adalah pendiri Kozin. Kozin lahir dari pengalaman mengelola kos sendiri, dan sekarang dibuka untuk pemilik kos lain.`,
      `${SITE.founder} is the founder of Kozin. Kozin grew out of running a kos, and is now open to other kos owners.`,
    );
  return (
    <section id="tentang" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div className="flex items-start gap-5">
          <span aria-hidden="true" className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-chrome font-display text-4xl font-extrabold text-gold-400">
            {SITE.founder.charAt(0)}
          </span>
          <div>
            <h2 className="font-display text-3xl font-extrabold">{t(`Halo, saya ${SITE.founder}.`, `Hi, I'm ${SITE.founder}.`)}</h2>
            <p className="mt-3 leading-relaxed text-stone-600">{about}</p>
          </div>
        </div>
        <div className="rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200">
          <h3 className="text-lg font-bold">{t("Hubungi saya", "Get in touch")}</h3>
          <p className="mt-1 text-stone-600">{t("Pertanyaan, demo, atau sekadar ngobrol soal kos.", "Questions, a demo, or just a chat about running a kos.")}</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <a
              href={waLink(t(`Halo ${SITE.founder}, saya mau tanya soal Kozin.`, `Hi ${SITE.founder}, I have a question about Kozin.`))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1f7a4d] px-5 font-semibold text-white hover:bg-[#19653f]"
            >
              <WaGlyph /> WhatsApp
            </a>
            <a href={`mailto:${SITE.email}`} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-white px-5 font-semibold text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400">
              {SITE.email}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function WaGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.7-.3-1.4-.7-2-1.3-.5-.5-1-1.1-1.3-1.7-.1-.2 0-.4.1-.5l.4-.5.3-.4v-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.3-.9 2.1 0 .9.4 1.8 1 2.6 1.1 1.5 2.4 2.7 4.1 3.4 1.4.6 2.2.7 3 .4.6-.2 1.2-.6 1.5-1.2.1-.3.2-.7.1-1-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

export function WaFloat({ t }: { t: T }) {
  return (
    <a
      href={waLink(t(`Halo ${SITE.founder}, saya mau tanya soal Kozin.`, `Hi ${SITE.founder}, I have a question about Kozin.`))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("Chat lewat WhatsApp", "Chat on WhatsApp")}
      className="fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#25d366] px-5 font-semibold text-[#0b3d22] shadow-xl hover:bg-[#2be06f]"
    >
      <WaGlyph />
      <span className="hidden sm:inline">{t("Tanya via WhatsApp", "Ask on WhatsApp")}</span>
    </a>
  );
}
