import type { Lang, T } from "@/lib/i18n-shared";
import Image from "next/image";
import { gatewayReady } from "@/lib/gateway";
import { PLANS, SITE, waLink } from "@/lib/site";
import { Mail } from "lucide-react";
import { ContactForm } from "./contact-form";
import { FaqFriends } from "./faq-friends";
import { SECTION, SectionHead } from "./section-head";
import { Glow } from "./decor";

// Answers describe what Kozin does today. Keep them true when features change.
export function Faq({ t }: { t: T }) {
  const trial = PLANS.filter((p) => p.trialDays);
  const qa: [string, string][] = [
    [
      t("Apakah data penghuni aman, dan siapa yang bisa melihat foto KTP?", "Is my tenants' data safe, and who can see the KTP photos?"),
      t(
        "Foto KTP, KK, dan buku nikah disimpan di penyimpanan privat, tidak pernah lewat tautan publik. Hanya akun pemilik yang bisa membukanya, dan tautan untuk melihatnya kedaluwarsa dalam 5 menit. Foto KTP penghuni yang sudah keluar dihapus setelah 3 bulan, saat Anda membuka Dashboard. Data kos Anda tidak tercampur dengan kos lain.",
        "KTP, family card and marriage book photos sit in private storage, never behind a public link. Only owner accounts can open them, and each viewing link expires after 5 minutes. ID photos of tenants who moved out are deleted after 3 months, when you open the Dashboard. Your kos's data is never mixed with another kos.",
      ),
    ],
    [
      t("Bisa dipakai di HP dan komputer? Perlu pasang aplikasi?", "Does it work on a phone and a computer? Do I need to install an app?"),
      t(
        "Bisa keduanya. Kozin dibuka di browser, jadi jalan di HP, tablet, laptop, maupun komputer, dengan data yang sama di semuanya. Tidak perlu pasang apa pun. Aplikasi HP direncanakan, belum ada tanggal.",
        "Both. Kozin opens in the browser, so it runs on phones, tablets, laptops and computers, with the same data on each. Nothing to install. A phone app is planned, with no date yet.",
      ),
    ],
    [
      t("Apakah penghuni perlu punya akun?", "Do my tenants need an account?"),
      t(
        "Tidak. Penghuni cukup menerima pengingat di WhatsApp seperti biasa. Halaman khusus penghuni direncanakan, belum ada tanggal.",
        "No. Tenants simply get reminders on WhatsApp as usual. A page for tenants is planned, with no date yet.",
      ),
    ],
    [
      t("Bagaimana penghuni membayar? Apakah Kozin memotong biaya?", "How do tenants pay? Does Kozin take a cut?"),
      t(
        "Penghuni bayar langsung ke Anda: transfer bank, QRIS, atau e-wallet (GoPay, DANA, OVO…). Anda bisa menambah sampai 2 cara bayar selain rekening utama, dan semuanya tertulis di tagihan WhatsApp. Setelah uang masuk, Anda tandai lunas di Kozin. Uang tidak pernah lewat Kozin, jadi tidak ada potongan per pembayaran.",
        "Tenants pay you directly: bank transfer, QRIS or e-wallet (GoPay, DANA, OVO…). You can add up to 2 ways to pay besides your main account, and all of them are listed in the WhatsApp bill. Once the money is in, you mark the bill paid in Kozin. The money never passes through Kozin, so there's no fee per payment.",
      ),
    ],
    [
      t("Bisa ubah kata-kata pesan WhatsApp?", "Can I change the WhatsApp wording?"),
      t(
        "Bisa. Ada 7 pesan yang bisa Anda tulis ulang: pengingat tagihan, tagihan tamu, tagihan layanan, peringatan telat, bukti pembayaran, panggil teknisi AC, dan jadwal perawatan gedung. Nama penghuni, kamar, dan jumlah terisi sendiri, dan Anda bisa melihat contohnya sebelum menyimpan.",
        "Yes. There are 7 messages you can rewrite: bill reminder, guest bill, service bill, late warning, payment receipt, AC technician request and building upkeep booking. The tenant's name, room and amount fill themselves in, and you see a sample before saving.",
      ),
    ],
    [
      t("Kamar saya pakai nama sendiri, bukan 1-1 atau 2-1. Bisa?", "My rooms have their own names, not 1-1 or 2-1. Is that OK?"),
      t(
        "Bisa. Kode kamar otomatis lantai-nomor, tapi bisa diganti, misalnya A1 atau VIP-2 (maks. 12 huruf), juga untuk kamar yang sudah ada. Kamar yang lebih besar atau punya kamar mandi dalam bisa diberi harga sendiri, lengkap dengan catatan alasannya.",
        "Yes. Room codes start as floor-number, but you can change them, for example A1 or VIP-2 (up to 12 characters), even for rooms you already have. A bigger room or one with its own bathroom can have its own price, with a note saying why.",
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
        "Bisa. Akun staf melihat kamar, penghuni, dan fasilitas untuk bekerja, tetapi angka keuangan disembunyikan dan halaman tagihan hanya untuk pemilik. Anda mengundang staf sendiri lewat tautan yang berlaku 7 hari. Basic termasuk 1 akun staf, Pro staf tanpa batas.",
        "Yes. Staff accounts see rooms, tenants and facilities to do their work, but money figures are hidden and the billing pages are owner-only. You invite staff yourself with a link that works for 7 days. Basic includes 1 staff account, Pro has unlimited staff.",
      ),
    ],
    [
      t("Apakah bisa untuk penghuni pasutri dan dokumennya?", "Does it handle couples and their documents?"),
      t(
        "Bisa. Pilih jenis kos Anda (putri, putra, Texas atau pasutri) di menu Kos Saya. Kamar pasutri mencatat dua penghuni, dan Kozin meminta dokumen yang Anda tentukan sebelum masuk, awalnya KTP suami dan istri plus buku nikah atau KK. Kos yang tidak menerima pasutri tidak menampilkan pilihan itu.",
        "Yes. Pick your kos type (women, men, mixed or couples) in My Kos. A couple's room records both people, and Kozin asks for the documents you choose before move-in, by default both KTPs plus a marriage book or family card. A kos that doesn't take couples doesn't show that option.",
      ),
    ],
    [
      t("Bisakah satu akun untuk beberapa kos?", "Can one account run several kos?"),
      t(
        "Segera, lewat paket Juragan: 2–5 kos dalam satu akun, dengan ringkasan semua kos di satu layar. Sampai paket itu dibuka, satu akun untuk satu kos, jadi buat akun terpisah untuk tiap kos.",
        "Soon, with the Juragan plan: 2–5 kos in one account, all summed up on one screen. Until it opens, one account runs one kos, so create a separate account for each.",
      ),
    ],
    [
      t("Apakah ada masa coba gratis?", "Is there a free trial?"),
      t(
        `Ada. ${trial.map((p) => p.name).join(" dan ")} bisa dicoba gratis ${trial[0]?.trialDays ?? 7} hari, tanpa kartu kredit. Paket Free bisa dipakai seterusnya, dan Juragan dibuka setelah siap.`,
        `Yes. ${trial.map((p) => p.name).join(" and ")} can be tried free for ${trial[0]?.trialDays ?? 7} days, with no credit card. Free has no time limit, and Juragan opens once it's ready.`,
      ),
    ],
    // Only once owners can really pay.
    ...(gatewayReady()
      ? ([
          [
            t("Bagaimana saya membayar langganan Kozin?", "How do I pay for my Kozin plan?"),
            t(
              "Dari menu Langganan, lewat Midtrans: QRIS atau GoPay, atau virtual account bank untuk jumlah besar. Bayar per bulan atau per tahun. Tidak ada tagihan otomatis, Anda memperpanjang sendiri.",
              "From the Subscription menu, through Midtrans: QRIS or GoPay, or a bank virtual account for larger amounts. Pay monthly or yearly. Nothing is charged automatically; you renew yourself.",
            ),
          ],
        ] satisfies [string, string][])
      : []),
    [
      t("Apa yang terjadi kalau saya berhenti berlangganan?", "What happens if I stop paying?"),
      t(
        "Akun menjadi hanya-baca: semua data tetap bisa dilihat, tetapi tidak bisa ditambah atau diubah sampai Anda berlangganan lagi atau pindah ke Free (maks. 10 kamar). Data tidak hilang.",
        "Your account becomes read-only: you can still see all your data, but you can't add or change anything until you subscribe again or move to Free (up to 10 rooms). Nothing is lost.",
      ),
    ],
    [
      t("Apakah data saya bisa diekspor atau dihapus?", "Can I export or delete my data?"),
      t(
        "Mulai paket Basic, laporan keuangan bisa diunduh sebagai CSV kapan saja, dan backup semua data dalam satu file ZIP segera menyusul. Untuk salinan data di paket lain atau menghapus akun, kirim pesan lewat formulir di bawah.",
        "From Basic up, the financial report downloads as CSV any time, and a one-file ZIP backup of all your data is coming. For a copy of your data on other plans, or to delete your account, send a message with the form below.",
      ),
    ],
  ];
  // The questions people ask first; the rest open with one tap.
  const first = [0, 1, 3, 6, 7, 10];
  const item = ([q, a]: [string, string]) => (
    <details key={q} className="group/q px-5">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold">
        {q}
        <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-lg transition-transform group-open/q:rotate-45">
          +
        </span>
      </summary>
      <p className="pb-5 leading-relaxed text-stone-600">{a}</p>
    </details>
  );
  const rest = qa.filter((_, i) => !first.includes(i));
  return (
    <section id="faq" className={SECTION}>
      <div className="mx-auto max-w-3xl">
        <SectionHead title={t("Pertanyaan yang sering ditanyakan", "Frequently asked questions")} />
        <div className="relative">
          <FaqFriends />
          <div className="divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">{qa.filter((_, i) => first.includes(i)).map(item)}</div>
        </div>
        <details className="group mt-5">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-3 font-semibold text-emerald-800">
            {t(`${rest.length} pertanyaan lain`, `${rest.length} more questions`)}
            <span aria-hidden="true" className="text-lg transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="mt-3 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">{rest.map(item)}</div>
        </details>
      </div>
    </section>
  );
}

export function About({ t, lang, open }: { t: T; lang: Lang; open: boolean }) {
  const about =
    (lang === "en" ? SITE.aboutEn : SITE.aboutId) ||
    t("Kozin lahir dari pengalaman mengelola kos sendiri. Sekarang dibuka untuk pemilik kos lain.", "Kozin grew out of running a kos. It's now open to other kos owners.");
  const row = "flex min-h-16 items-center gap-4 rounded-xl bg-air-ink/8 px-4 py-3 ring-1 ring-air-ink/10 hover:bg-air-ink/12";
  return (
    <section id="tentang" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Bicara langsung dengan pembuatnya.", "Talk to the person who makes it.")} />
        <div className="relative isolate">
        <Glow warm />
        <div className="grid overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 lg:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col justify-center bg-brand-panel p-6 text-air-ink">
            <div className="flex items-center gap-4">
              <Image
                src="/about/ahza-3.jpg"
                alt={t(`Foto ${SITE.founder}`, `Photo of ${SITE.founder}`)}
                width={240}
                height={240}
                className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-2 ring-gold-400"
              />
              <div>
                <p className="font-display text-lg font-bold">{t(`Halo, saya ${SITE.founder}.`, `Hi, I'm ${SITE.founder}.`)}</p>
                <p className="text-sm text-air-soft">{t("Pendiri Kozin", "Founder of Kozin")}</p>
              </div>
            </div>
            <p className="mt-5 leading-relaxed text-air-soft">{about}</p>
            <div className="mt-6 space-y-3">
              <a href={waLink(t(`Halo ${SITE.founder}, saya mau tanya soal Kozin.`, `Hi ${SITE.founder}, I have a question about Kozin.`))} target="_blank" rel="noopener noreferrer" className={row}>
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1f7a4d] text-snow"><WaGlyph /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">WhatsApp</span>
                  <span className="block text-sm text-air-soft">{SITE.whatsappText}</span>
                </span>
              </a>
              <a href={`mailto:${SITE.email}`} className={row}>
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-500 text-on-gold"><Mail className="h-5 w-5" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">Email</span>
                  <span className="block text-sm text-air-soft">{SITE.email}</span>
                </span>
              </a>
            </div>
          </div>
          <div id="kontak" className="scroll-mt-20 p-6">
            <h3 className="text-lg">{open ? t("Kirim pertanyaan", "Send a question") : t("Masuk daftar tunggu", "Join the waitlist")}</h3>
            <p className="mb-5 mt-1 text-sm text-stone-600">
              {open ? t("Saya balas lewat email.", "I'll reply by email.") : t("Saya kabari begitu pendaftaran dibuka.", "I'll tell you as soon as sign-up opens.")}
            </p>
            <ContactForm open={open} />
          </div>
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
