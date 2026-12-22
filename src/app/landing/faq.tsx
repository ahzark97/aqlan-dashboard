import type { Lang, T } from "@/lib/i18n-shared";
import Image from "next/image";
import { PLANS, SITE, waLink } from "@/lib/site";
import { ContactForm } from "./contact-form";

// Answers describe what Kozin does today. Keep them true when features change.
export function Faq({ t }: { t: T }) {
  const trial = PLANS.filter((p) => p.trialDays);
  const qa: [string, string][] = [
    [
      t("Apakah data penghuni aman, dan siapa yang bisa melihat foto KTP?", "Is my tenants' data safe, and who can see the KTP photos?"),
      t(
        "Foto KTP, KK, dan buku nikah disimpan di penyimpanan privat, tidak pernah lewat tautan publik. Hanya akun pemilik yang bisa membukanya, dan tautan untuk melihatnya kedaluwarsa dalam 5 menit. Data kos Anda tidak tercampur dengan kos lain.",
        "KTP, family card and marriage book photos sit in private storage, never behind a public link. Only owner accounts can open them, and each viewing link expires after 5 minutes. Your kos's data is never mixed with another kos.",
      ),
    ],
    [
      t("Bisa dipakai di HP dan komputer? Perlu pasang aplikasi?", "Does it work on a phone and a computer? Do I need to install an app?"),
      t(
        "Bisa keduanya. Kozin dibuka di browser, jadi jalan di HP, tablet, laptop, maupun komputer, dengan data yang sama di semuanya. Tidak perlu pasang apa pun. Aplikasi HP sedang disiapkan.",
        "Both. Kozin opens in the browser, so it runs on phones, tablets, laptops and computers, with the same data on each. Nothing to install. A phone app is on the way.",
      ),
    ],
    [
      t("Apakah penghuni perlu punya akun?", "Do my tenants need an account?"),
      t(
        "Tidak. Penghuni cukup menerima pengingat di WhatsApp seperti biasa. Halaman khusus penghuni sedang disiapkan.",
        "No. Tenants simply get reminders on WhatsApp as usual. A page for tenants is on the way.",
      ),
    ],
    [
      t("Bagaimana penghuni membayar? Apakah Kozin memotong biaya?", "How do tenants pay? Does Kozin take a cut?"),
      t(
        "Penghuni transfer langsung ke rekening Anda, lalu Anda tandai lunas di Kozin. Uang tidak pernah lewat Kozin, jadi tidak ada potongan per pembayaran.",
        "Tenants transfer straight to your bank account, and you mark the bill paid in Kozin. The money never passes through Kozin, so there's no fee per payment.",
      ),
    ],
    [
      t("Bisakah saya memasukkan penghuni yang sudah tinggal?", "Can I add tenants who already live there?"),
      t(
        "Bisa. Tambahkan sebagai penghuni lama beserta tanggal masuk dan yang sudah dibayar. Tagihan berikutnya berjalan dari situ.",
        "Yes. Add them as existing tenants with their move-in date and what they've already paid. The next bills carry on from there.",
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
      t("Apakah bisa untuk penghuni pasutri dan dokumennya?", "Does it handle couples and their documents?"),
      t(
        "Bisa. Pilih jenis kos Anda (putri, putra, Texas atau pasutri) di panduan setup. Kamar pasutri mencatat dua penghuni, dan Kozin meminta KTP suami dan istri plus buku nikah atau KK sebelum masuk. Kos yang tidak menerima pasutri tidak menampilkan pilihan itu.",
        "Yes. Pick your kos type (women, men, mixed or couples) in the setup guide. A couple's room records both people, and Kozin asks for both KTPs plus a marriage book or family card before move-in. A kos that doesn't take couples doesn't show that option.",
      ),
    ],
    [
      t("Bisakah satu akun untuk beberapa kos?", "Can one account run several kos?"),
      t(
        "Untuk saat ini satu akun untuk satu kos. Punya lebih dari satu kos? Buat akun terpisah untuk tiap kos.",
        "For now, one account runs one kos. Have more than one? Create a separate account for each.",
      ),
    ],
    [
      t("Apakah ada masa coba gratis?", "Is there a free trial?"),
      t(
        `Ada, untuk paket ${trial.map((p) => `${p.name} selama ${p.trialDays} hari`).join(" dan ")}, tanpa kartu kredit. Paket lain langsung berbayar. Paket Free bisa dipakai seterusnya.`,
        `Yes, for ${trial.map((p) => `${p.name} for ${p.trialDays} days`).join(" and ")}, with no credit card. Other plans are paid from the start. The Free plan has no time limit.`,
      ),
    ],
    [
      t("Apa yang terjadi kalau saya berhenti berlangganan?", "What happens if I stop paying?"),
      t(
        "Akun menjadi hanya-baca: semua data tetap bisa dilihat, tetapi tidak bisa ditambah atau diubah sampai Anda berlangganan lagi. Data tidak hilang.",
        "Your account becomes read-only: you can still see all your data, but you can't add or change anything until you subscribe again. Nothing is lost.",
      ),
    ],
    [
      t("Apakah data saya bisa diekspor atau dihapus?", "Can I export or delete my data?"),
      t(
        "Laporan keuangan bisa diunduh sebagai CSV kapan saja. Untuk salinan semua data atau menghapus akun, kirim pesan lewat formulir di bawah.",
        "The financial report downloads as CSV any time. For a copy of all your data or to delete your account, send a message with the form below.",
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
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1fr] lg:items-start">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/about/ahza-3.jpg"
            alt={t(`Foto ${SITE.founder}`, `Photo of ${SITE.founder}`)}
            width={480}
            height={480}
            className="h-40 w-40 rounded-3xl object-cover object-center shadow-lg ring-4 ring-gold-400/60 sm:h-48 sm:w-48"
          />
          <h2 className="mt-6 font-display text-3xl font-extrabold">{t(`Halo, saya ${SITE.founder}.`, `Hi, I'm ${SITE.founder}.`)}</h2>
          <p className="mt-3 max-w-lg leading-relaxed text-stone-600">{about}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href={waLink(t(`Halo ${SITE.founder}, saya mau tanya soal Kozin.`, `Hi ${SITE.founder}, I have a question about Kozin.`))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1f7a4d] px-5 font-semibold text-white hover:bg-[#19653f]"
            >
              <WaGlyph /> WhatsApp
            </a>
            <a href={`mailto:${SITE.email}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 font-semibold text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400">
              {SITE.email}
            </a>
          </div>
        </div>
        <div id="kontak" className="scroll-mt-24 rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200">
          <h3 className="text-lg font-bold">{t("Kirim email ke saya", "Send me an email")}</h3>
          <p className="mb-4 mt-1 text-sm text-stone-600">
            {t("Minta dikabari saat pendaftaran dibuka, tanya soal fitur, atau ajukan permintaan data.", "Ask to be told when sign-up opens, ask about features, or make a data request.")}
          </p>
          <ContactForm />
        </div>
        <figure className="lg:col-span-2">
          <Image
            src="/about/kost-aqlan-lorong.webp"
            alt={t("Lorong lantai atas Kost Aqlan Kemayoran, dengan pintu kamar di kiri dan roster di kanan", "Upstairs corridor at Kost Aqlan Kemayoran, room doors on the left and ventilation blocks on the right")}
            width={1600}
            height={893}
            sizes="(min-width: 1152px) 1152px, 100vw"
            className="h-64 w-full rounded-3xl object-cover object-center shadow-lg ring-1 ring-stone-200 sm:h-80"
          />
          <figcaption className="mt-3 text-center text-sm text-stone-600">
            {t("Kost Aqlan Kemayoran, kos yang saya kelola sendiri dengan Kozin.", "Kost Aqlan Kemayoran, the kos I run myself with Kozin.")}
          </figcaption>
        </figure>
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
