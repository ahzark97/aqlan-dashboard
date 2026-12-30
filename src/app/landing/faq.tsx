import { WhatsAppLogo } from "@/components/wa-chat";
import type { Lang, T } from "@/lib/i18n-shared";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { gatewayReady } from "@/lib/gateway";
import { PLANS, SITE, waLink } from "@/lib/site";
import { ContactForm } from "./contact-form";
import { FoldForm } from "./fold-form";
import { FaqTopics, type FaqRoom } from "./faq-topics";
import { SECTION, SectionHead, Title } from "./section-head";
import { Glow } from "./decor";
import { Pic } from "@/components/pic";

// Answers describe what Kozin does today. Keep them true when features change.
export function Faq({ t, open }: { t: T; open: boolean }) {
  const trial = PLANS.filter((p) => p.trialDays);
  // Each question belongs to one topic below; see "rooms".
  const qa = {
    coba: [
      t("Bisa coba dulu?", "Can I try it first?"),
      t(
        `${open ? "Bisa. Daftar dan siapkan properti Anda sekarang, lalu tunggu 1–3 hari kerja sampai aksesnya kami buka. Kami kabari lewat email." : "Demo di halaman ini bisa dicoba sekarang. Begitu pendaftaran dibuka:"} Free tidak ada batas waktunya, dan ${trial.map((p) => p.name).join(" atau ")} bisa dicoba gratis ${trial[0]?.trialDays ?? 7} hari, tanpa kartu kredit, dihitung sejak akses Anda dibuka. Selama menunggu tidak ada yang perlu dibayar. Juragan dibuka setelah siap.`,
        `${open ? "Yes. Sign up and set up your property now, then wait 1–3 working days for us to open your access. We email you." : "You can try the demo on this page now. Once sign-up opens:"} Free has no time limit, and you can try ${trial.map((p) => p.name).join(" or ")} free for ${trial[0]?.trialDays ?? 7} days, no credit card, counted from the day you get access. There's nothing to pay while you wait. Juragan opens once it's ready.`,
      ),
    ],
    potongan: [
      t("Ada potongan dari uang sewa atau biaya tersembunyi?", "Does Kozin take a cut of the rent, or charge hidden fees?"),
      t(
        "Tidak ada. Penghuni bayar langsung ke Anda: transfer bank, QRIS, atau e-wallet (GoPay, DANA, OVO…), jadi uangnya tidak pernah lewat Kozin. Ke Kozin, Anda hanya membayar harga paket. Setelah uang sewa masuk, Anda tandai lunas. Rekening utama dan sampai 2 cara bayar lain tertulis di tagihan WhatsApp.",
        "No. Tenants pay you directly by bank transfer, QRIS or e-wallet (GoPay, DANA, OVO…), so the money never passes through Kozin. All you pay Kozin is the plan price. Once the rent is in, you mark the bill paid. Your main account and up to 2 other ways to pay are listed in the WhatsApp bill.",
      ),
    ],
    pindah: [
      t("Saya masih pakai buku atau Excel. Susah pindahnya?", "I still use a notebook or Excel. Is it hard to switch?"),
      t(
        "Tidak. Pilih file Excel atau CSV Anda, atau tempel dari Google Sheets. Kozin mengenali kolomnya, membuat kamar yang belum ada, dan menunjukkan baris yang perlu dibetulkan sebelum disimpan. Sewa yang sudah jatuh tempo dicatat lunas, kecuali yang Anda tandai belum bayar, dan impornya bisa dibatalkan 7 hari. Foto KTP diunggah belakangan per kamar. Riwayat penghuni lama juga bisa diimpor, dan mulai paket Pro juga biaya dan barang. Masih pakai buku? Tambahkan penghuninya satu per satu dengan tanggal masuknya.",
        "No. Choose your Excel or CSV file, or paste from Google Sheets. Kozin recognises the columns, makes rooms that don't exist yet, and shows which rows need correcting before anything is saved. Rent already due is recorded as paid, except where you mark it unpaid, and you can undo the import for 7 days. ID photos are uploaded later, per room. Past tenants can be imported too, and from Pro up also costs and items. Still using a notebook? Add the tenants one by one with their move-in date.",
      ),
    ],
    aman: [
      t("Data saya dan foto KTP penghuni aman?", "Is my data safe, and my tenants' KTP photos?"),
      t(
        "Di aplikasi, data Anda hanya bisa dibuka akun Anda dan staf yang Anda undang, terpisah dari pemilik lain. Foto KTP, KK, dan buku nikah hanya bisa dilihat akun pemilik: disimpan di penyimpanan privat, dan tautan untuk melihatnya kedaluwarsa dalam 5 menit. Nyalakan login dua langkah kalau mau lebih aman: selain kata sandi, masuk juga butuh kode dari HP Anda. Setelah penghuni keluar, fotonya dihapus 3 bulan kemudian, saat Anda membuka Dashboard. Foto KTP tamu sewa harian mengikuti aturan yang sama.",
        "In the app, only you and the staff you invite can open your data, kept apart from every other owner's. KTP, family card and marriage book photos are for owner accounts only: they sit in private storage, and each viewing link expires after 5 minutes. For more protection, turn on two-step sign-in: besides the password, signing in then needs a code from your phone. Three months after a tenant moves out, their photos are deleted when you open the Dashboard. ID photos of guests by the day follow the same rule.",
      ),
    ],
    penjaga: [
      t("Bisa dipakai staf tanpa melihat uang?", "Can my staff use it without seeing the money?"),
      t(
        "Bisa. Anda memilih perannya saat mengundang. Cleaner melihat kamar, tugas, dan barang, tanpa nama penghuni. Caretaker juga melihat kontak penghuni, dan angka uang disembunyikan kecuali Anda izinkan. Admin mengurus penghuni baru, tagihan, dan biaya, tapi harga, rekening, diskon, dan deposit tetap hanya Anda yang bisa mengubah. Tugas bisa untuk semua, untuk satu orang, atau terbagi sendiri per jenis pekerjaan yang Anda atur sekali. Tugas keuangan tidak terlihat oleh cleaner dan caretaker, kecuali yang menulis atau ditugaskan. Anda melihat foto hasilnya, dan siapa mengubah data apa. Undangannya lewat tautan yang berlaku 7 hari. Mulai paket Pro, sampai 3 orang.",
        "Yes. You choose the role when you invite them. A cleaner sees rooms, tasks and items, without tenants' names. A caretaker also sees tenants' contacts, and money figures are hidden unless you allow them. An admin handles new tenants, bills and costs, but only you can change prices, the bank account, discounts and deposits. A task can be for everyone, for one person, or go by itself to whoever does that kind of work, which you set once. Cleaners and caretakers don't see finance tasks, unless they wrote it or it's given to them. You see a photo of the result, and who changed what. You invite them with a link that works for 7 days. From Pro up, for up to 3 people.",
      ),
    ],
    berhenti: [
      t("Kalau saya berhenti berlangganan, data hilang?", "If I stop paying, do I lose my data?"),
      t(
        "Tidak. Semua data tetap bisa dilihat, tetapi tidak bisa ditambah atau diubah sampai Anda berlangganan lagi atau pindah ke Free (maks. 10 kamar atau rumah).",
        "No. You can still see everything, but you can't add or change anything until you subscribe again or move to Free (up to 10 rooms or houses).",
      ),
    ],
    banyak: [
      t("Satu akun bisa untuk beberapa properti?", "Can one account run several properties?"),
      t(
        "Segera, dengan paket Juragan: sampai 8 properti dalam satu akun, campuran kos dan kontrakan berapa pun, ringkasannya di satu layar. Belum ada tanggal. Untuk sekarang, satu akun untuk satu properti, jadi buat akun terpisah untuk masing-masing.",
        "Soon, with the Juragan plan: up to 8 properties in one account, in any mix of kos and rental houses, all on one screen. There's no date yet. For now, one account runs one property, so create a separate account for each.",
      ),
    ],
    akun: [
      t("Penghuni perlu punya akun?", "Do my tenants need an account?"),
      t(
        "Tidak. Mereka cukup menerima pesan WhatsApp dari Anda, seperti biasa. Kontrak ditandatangani lewat tautan, dan kerusakan bisa dilaporkan lewat QR di kamar kalau Anda menyalakannya, semua tanpa akun. Halaman khusus penghuni direncanakan, belum ada tanggal.",
        "No. They just get your WhatsApp messages, as usual. Contracts are signed from a link, and if you switch it on they can report damage from a QR code in the room, all without an account. A page for tenants is planned, with no date yet.",
      ),
    ],
    pasang: [
      t("Harus pasang aplikasi?", "Do I need to install an app?"),
      t(
        "Tidak. Buka Kozin di browser HP, tablet, atau komputer, datanya sama di semuanya. Di HP, Kozin juga bisa dipasang ke layar utama lewat Akun saya, tanpa Play Store. Aplikasi di Play Store direncanakan, belum ada tanggal.",
        "No. Open Kozin in the browser on your phone, tablet or computer, and you see the same data on each. On a phone you can also put Kozin on your home screen from My account, without the Play Store. An app in the Play Store is planned, with no date yet.",
      ),
    ],
    hilang: [
      t("HP saya hilang atau ganti baru. Datanya ikut hilang?", "I lost or changed my phone. Is my data gone?"),
      t(
        "Tidak. Datanya tersimpan online, bukan di HP. Masuk dengan akun yang sama di HP baru dan semuanya ada. Kalau HP hilang, ganti kata sandi Anda; perangkat lain otomatis dikeluarkan, paling lama sekitar 1 jam kemudian. Memakai login dua langkah? Daftarkan HP cadangan sejak awal. Kalau semua HP Anda hilang, tulis ke " + SITE.email + ".",
        "No. Your data is stored online, not on your phone. Sign in with the same account on the new one and it's all there. If your phone is lost, change your password; other devices are signed out automatically, within about an hour. Using two-step sign-in? Add a spare phone from the start. If you lose them all, write to " + SITE.email + ".",
      ),
    ],
    blokir: [
      t("Nomor WhatsApp saya bisa diblokir karena mengirim tagihan?", "Could my WhatsApp number get blocked for sending bills?"),
      t(
        "Risikonya kecil, tapi keputusan ada di WhatsApp, jadi kami tidak bisa menjaminnya. Kozin tidak mengirim pesan massal: pesannya disiapkan, lalu Anda mengirimnya satu per satu dari WhatsApp Anda sendiri, seperti chat biasa. Kirim hanya ke penghuni Anda.",
        "The risk is small, but WhatsApp decides, so we can't promise it. Kozin doesn't send bulk messages: it prepares each one, and you send it yourself from your own WhatsApp, like a normal chat. Only message your own tenants.",
      ),
    ],
    bayar: [
      t("Bagaimana cara membayar Kozin?", "How do I pay for Kozin?"),
      t(
        "Dari menu Langganan, lewat Midtrans: QRIS, GoPay, atau virtual account bank untuk jumlah besar. Bisa per bulan atau per tahun. Kozin tidak menarik uang sendiri, Anda memperpanjang sendiri. Bayar saat masa coba? Sisa harinya ditambahkan ke paket Anda.",
        "From the Subscription menu, through Midtrans: QRIS, GoPay, or a bank virtual account for larger amounts. Pay monthly or yearly. Nothing is charged automatically, you renew yourself. Paying during the trial? The days left are added to your plan.",
      ),
    ],
    kontrak: [
      t("Kontraknya bisa ditandatangani dari HP?", "Can tenants sign the contract on their phone?"),
      t(
        "Bisa, mulai paket Pro. Isi kontrak dan peraturan Anda tulis sendiri dari contoh yang tersedia. Kirim tautannya lewat WhatsApp, penghuni membaca, menyetujui, dan tanda tangan dengan jari tanpa membuat akun, lalu PDF-nya bisa disimpan kedua pihak. Ini tanda tangan elektronik biasa, tanpa sertifikat. Perlu e-meterai? Tempel lewat layanan resmi Peruri, lalu unggah hasilnya ke Kozin.",
        "Yes, from Pro up. You write your own contract and house rules, starting from an example. Send the link on WhatsApp; the tenant reads, agrees and signs with a finger, no account needed, and you can both save the PDF. It is a simple electronic signature, without a certificate. Need e-meterai (digital stamp duty)? Add it at an official Peruri service, then upload the result to Kozin.",
      ),
    ],
    kost: [
      t("Kozin cocok untuk kost seperti apa?", "What kind of kos is Kozin for?"),
      t(
        "Kost putri, putra, campur, atau pasutri, dari beberapa kamar sampai puluhan. Kost kecil sampai 10 kamar gratis. Kost yang lebih besar, atau yang punya penjaga, biasanya butuh Pro. Kamarnya bisa beda harga, dan nama kamarnya bebas.",
        "A kos for women, men, both or couples, from a few rooms to dozens. Up to 10 rooms is free. A bigger kos, or one with a caretaker, usually needs Pro. Rooms can have different prices and any name you like.",
      ),
    ],
    kontrakan: [
      t("Bisa untuk kontrakan juga?", "Does it work for rental houses too?"),
      t(
        "Bisa. Pilih Kontrakan saat menyiapkan akun, dan denahnya jadi deretan rumah per blok di pinggir jalan. Sewanya bisa per 1 sampai 36 bulan, misalnya tahunan, dan tiap rumah boleh punya harga sendiri. Penyewa juga bisa membayar di muka, sampai 5 tahun, dengan potongan yang Anda tentukan. Sebelum masa sewa habis, Dashboard mengingatkan Anda. Kondisi rumah, angka meteran, dan kunci bisa dicatat saat penyewa masuk dan keluar. Harga paketnya sama: 10 unit pertama gratis. Satu akun untuk satu jenis, dan pilihannya tidak bisa diubah setelah disimpan; kos dan kontrakan dalam satu akun menyusul di paket Juragan.",
        "Yes. Choose House rental when you set up, and your map becomes a street with blocks of houses. Rent can cover 1 to 36 months, a year for example, and each house can have its own price. Tenants can also pay ahead, up to 5 years, with a discount you set. The Dashboard reminds you before a rent period ends. You can note the condition, meter readings and keys when tenants move in and out. Plans cost the same: the first 10 units are free. One account holds one kind, and the choice can't be changed once saved; a kos and houses together come with Juragan.",
      ),
    ],
    parkir: [
      t("Biaya parkir bisa ikut tagihan?", "Can parking go on the bill?"),
      t(
        "Bisa, di semua paket. Tentukan jenis kendaraan, biayanya, dan berapa yang muat. Catat kendaraan tiap penghuni, lalu biayanya masuk ke tagihan sewanya. Kendaraan yang gratis tetap bisa dicatat.",
        "Yes, on every plan. Set the kinds of vehicle, what each costs and how many fit. Note each tenant's vehicles and the fee goes on their rent bill. Free ones can be noted too.",
      ),
    ],
    pasutri: [
      t("Bisa untuk pasutri?", "Does it work for couples?"),
      t(
        "Bisa. Kamar pasutri mencatat dua penghuni, dan Kozin meminta dokumen yang Anda tentukan sebelum mereka masuk, awalnya KTP suami dan istri plus buku nikah atau KK. Jenis kos (putri, putra, Texas, atau pasutri) dipilih di menu Data Kos. Kalau kos Anda tidak menerima pasutri, pilihan itu tidak muncul.",
        "Yes. A couple's room records both people, and Kozin asks for the documents you choose before they move in, by default both KTPs plus a marriage book or family card. Pick your kos type (women, men, mixed or couples) in Kos Details. If you don't take couples, the option stays hidden.",
      ),
    ],
    kode: [
      t("Nama kamar saya bukan 1-1 atau 2-1. Bisa?", "My rooms aren't called 1-1 or 2-1. Is that OK?"),
      t(
        "Bisa. Ganti kodenya jadi A1, VIP-2, atau nama lain (maks. 12 huruf), juga untuk kamar yang sudah ada. Kamar yang lebih besar atau punya kamar mandi dalam bisa diberi harga sendiri, lengkap dengan alasannya.",
        "Yes. Rename them A1, VIP-2 or anything else (up to 12 characters), even rooms you already have. A bigger room or one with its own bathroom can have its own price, with a note saying why.",
      ),
    ],
    kwitansi: [
      t("Bisa kirim kwitansi resmi?", "Can I send a proper receipt?"),
      t(
        "Bisa, di semua paket. Kwitansi dan tagihan jadi PDF dengan logo Anda, dan kwitansinya memakai tanda tangan yang Anda pasang di halaman Akun saya. Tamu sewa harian (mulai paket Pro) juga dapat kwitansi PDF. Di HP yang mendukung, PDF-nya langsung dibagikan ke WhatsApp. Di komputer, PDF-nya terunduh dulu, lalu Anda lampirkan di chat.",
        "Yes, on every plan. Receipts and bills are PDFs with your logo, and receipts carry the signature you add under My account. Guests who rent by the day (from Pro up) get a PDF receipt too. On a phone that supports it, you share the PDF straight to WhatsApp. On a computer it downloads first, then you attach it in the chat.",
      ),
    ],
    kata: [
      t("Kata-kata pesan WhatsApp bisa diubah?", "Can I change the WhatsApp wording?"),
      t(
        "Bisa. Ada 50 pesan siap kirim untuk calon penyewa dan penghuni, bisa diubah dan ditambah. Nama, harga, dan kamar kosong terisi sendiri, dan mulai paket Pro Anda bisa menyimpan foto kos untuk disalin ke chat. Kata-kata di balik tombol Kozin juga bisa diubah, ada 8 pesan: pengingat tagihan, tagihan tamu, tagihan layanan, peringatan telat, bukti pembayaran, panggil teknisi AC, jadwal perawatan gedung, dan kirim kontrak. Anda melihat contohnya sebelum menyimpan.",
        "Yes. There are 50 ready-made messages for prospects and tenants, to change or add to. Names, prices and empty rooms fill themselves in, and from Pro up you can keep photos of your kos to paste in a chat. You can also change the 8 messages behind Kozin's own buttons: bill reminder, guest bill, service bill, late warning, payment receipt, AC technician request, building upkeep booking and sending a contract. You see a sample before saving.",
      ),
    ],
    semua: [
      t("Bisa kirim pesan ke semua penghuni atau ke grup?", "Can I message every tenant, or a group?"),
      t(
        "Bisa, mulai paket Pro, dan Anda yang menekan kirim. Untuk semua penghuni, Kozin membuka WhatsApp satu per satu dengan nama dan kamar yang sudah terisi. Untuk grup, Anda pilih grupnya di WhatsApp, atau simpan tautan grup di Kozin lalu tempel teksnya di sana. WhatsApp tidak punya tautan untuk mengirim ke semua orang sekaligus.",
        "Yes, from Pro up, and you press send. For every tenant, Kozin opens WhatsApp one person at a time with the name and room filled in. For a group, you pick it in WhatsApp, or save the group's link in Kozin and paste the text there. WhatsApp has no link that sends to everyone at once.",
      ),
    ],
    tamu: [
      t("Tamu menginap dan kerabat penghuni bisa ditagih?", "Can I charge for overnight guests and relatives?"),
      t(
        "Bisa untuk kos, di semua paket. Tamu dihitung per orang per malam. Kerabat penghuni juga bisa menyewa kamar kosong lain per hari, untuk 1 atau 2 orang. Harganya Anda tentukan sendiri. Mulai paket Pro, kamar kosong juga bisa disewakan harian ke umum, dibayar di depan, dan penghuni bulanan tetap didahulukan. Fitur ini mati dari awal: tanyakan dulu izin dan pajaknya ke pemerintah daerah Anda.",
        "Yes, for a kos, on every plan. Guests are charged per person per night. A tenant's relatives can also rent another empty room by the day, for 1 or 2 people. You set the prices. From Pro up, empty rooms can also be rented by the day to the public, paid up front, and monthly tenants still come first. It starts switched off: ask your local government about permits and tax first.",
      ),
    ],
    // The owner's promise (27 Dec 2026): 60 days' notice and a copy of the data.
    tutup: [
      t("Kalau Kozin tutup, data saya bagaimana?", "What happens to my data if Kozin shuts down?"),
      t(
        "Kami kabari Anda minimal 60 hari sebelumnya, dan Anda bisa minta salinan data Anda.",
        "We'll tell you at least 60 days ahead, and you can ask for a copy of your data.",
      ),
    ],
    unduh: [
      t("Data saya bisa diunduh atau dihapus?", "Can I download or delete my data?"),
      t(
        "Bisa. Mulai paket Pro, semua data bisa diunduh kapan saja dalam satu file ZIP: Excel berisi kamar, penghuni, kendaraan, tamu, sewa harian, tagihan, diskon, biaya, layanan, tugas, dan harga, ditambah foto dan kontraknya. Foto KTP hanya ikut kalau Anda memilihnya. Mau menghapus akun? Lewat Akun saya kalau tombolnya ada di sana, atau tulis ke info@kozin.id. Lewat Akun saya ada jeda 14 hari, bisa dibatalkan, dan selama itu salinan data terbuka untuk semua paket. Untuk salinan data di paket Free tanpa menghapus akun, kirim pesan lewat formulir di bawah.",
        "Yes. From Pro up, all your data downloads any time in one ZIP file: an Excel file with rooms, tenants, vehicles, guests, daily rent, bills, discounts, costs, services, tasks and prices, plus the photos and contracts. ID photos are only included if you choose so. Want to delete your account? Use My account if the button is there, or write to info@kozin.id. Under My account there's a 14-day wait, you can cancel, and during it every plan can download a copy. For a copy on Free without deleting the account, send a message with the form below.",
      ),
    ],
  } satisfies Record<string, [string, string]>;
  const rooms: FaqRoom[] = [
    { id: "mulai", name: t("Mulai", "Starting"), qa: [qa.coba, qa.kost, qa.kontrakan, qa.pindah, qa.pasang] },
    { id: "uang", name: t("Biaya", "Costs"), qa: [qa.potongan, qa.berhenti, ...(gatewayReady() ? [qa.bayar] : [])] }, // paying: only once owners really can
    { id: "data", name: t("Keamanan", "Safety"), qa: [qa.aman, qa.hilang, qa.unduh, qa.tutup] },
    { id: "wa", name: "WhatsApp", qa: [qa.kata, qa.semua, qa.blokir, qa.kwitansi] },
    { id: "kamar", name: t("Kamar & penghuni", "Rooms & tenants"), qa: [qa.akun, qa.kontrak, qa.parkir, qa.tamu, qa.pasutri, qa.kode] },
    { id: "tim", name: t("Staf & cabang", "Staff & branches"), qa: [qa.penjaga, qa.banyak] },
  ];
  return (
    <section id="faq" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <FaqTopics rooms={rooms}>
          <div className="mb-7"><Title>{t("Pertanyaan yang sering muncul.", "Questions owners ask.")}</Title></div>
        </FaqTopics>
      </div>
    </section>
  );
}

// LinkedIn's own blue, on the same key as the WhatsApp button.
const LINKEDIN = { "--key": "#0a66c2", "--key-side": "#063f79", "--key-ink": "#ffffff" } as CSSProperties;

function LinkedInLogo({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M4.9 3a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM3.1 8.9h3.6V21H3.1V8.9Zm5.9 0h3.4v1.7c.6-1 1.8-2 3.7-2 3.6 0 4.8 2.2 4.8 5.7V21h-3.6v-6c0-1.7-.5-3-2.2-3-1.8 0-2.5 1.3-2.5 3v6H9V8.9Z" />
    </svg>
  );
}

// While sign-up is closed the form is the point of the page, so it stays open.
const Fold = ({ open, label, children }: { open: boolean; label: string; children: ReactNode }) => (open ? <FoldForm label={label}>{children}</FoldForm> : <>{children}</>);

export function About({ t, lang, open }: { t: T; lang: Lang; open: boolean }) {
  const about =
    (lang === "en" ? SITE.aboutEn : SITE.aboutId) ||
    (open
      ? t("Saya membuat Kozin untuk mengurus kos sendiri. Sekarang pemilik kos dan kontrakan lain juga bisa memakainya. Ada pertanyaan? Tanya langsung ke saya.", "I built Kozin to run my own kos. Now other owners can use it too. Got a question? Ask me directly.")
      : t("Saya membuat Kozin untuk mengurus kos sendiri, dan sedang menyiapkannya untuk pemilik kos dan kontrakan lain. Ada pertanyaan? Tanya langsung ke saya.", "I built Kozin to run my own kos, and I'm getting it ready for other owners. Got a question? Ask me directly."));
  // The card comes in as one piece: its parts arriving one by one stuttered.
  const hello = t(`Halo, saya ${SITE.founder}.`, `Hi, I'm ${SITE.founder}.`);
  const box = "rounded-xl bg-air-ink/8 py-3 ring-1 ring-air-ink/10 hover:bg-air-ink/12 ";
  const half = box + "flex flex-col gap-2 px-3 sm:flex-row sm:items-center sm:gap-3 lg:max-xl:flex-col lg:max-xl:items-start"; // two on one line
  return (
    <section id="tentang" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Kenalan dengan pembuatnya.", "Meet the maker.")} />
        <div className="relative isolate">
        <Glow warm />
        <div className="reveal reveal-card slab slab-glass grid overflow-hidden rounded-2xl lg:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col justify-center bg-brand-panel/65 p-6 text-air-ink sm:p-8">
            <div className="flex items-center gap-5">
              {/* a little zoomed in: there is a sign in the corner of the photo */}
              <span className="block h-28 w-28 shrink-0 overflow-hidden rounded-3xl ring-2 ring-gold-400 sm:h-36 sm:w-36">
                <Image
                  src="/about/ahza-3.jpg"
                  alt={t(`Foto ${SITE.founder}`, `Photo of ${SITE.founder}`)}
                  width={240}
                  height={240}
                  className="h-full w-full origin-[40%_75%] scale-[1.16] object-cover"
                />
              </span>
              <div>
                <p className="font-display text-2xl font-bold leading-tight sm:text-3xl">{hello}</p>
                <p className="mt-1 text-air-soft">{t("Pendiri Kozin", "Founder of Kozin")}</p>
              </div>
            </div>
            <p className="mt-5 leading-relaxed text-air-soft">{about}</p>
            <div className="mt-6 space-y-3">
              <div className="grid grid-cols-[1.35fr_1fr] gap-3 sm:grid-cols-2 lg:max-xl:grid-cols-[1.2fr_1fr]">
                <a href={waLink(t(`Halo ${SITE.founder}, saya mau tanya soal Kozin.`, `Hi ${SITE.founder}, I have a question about Kozin.`))} target="_blank" rel="noopener noreferrer" className={half}>
                  <span aria-hidden="true" className="key key-green key-small mb-0.5 flex h-10 w-11 shrink-0 items-center justify-center rounded-xl"><WhatsAppLogo className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold">WhatsApp</span>
                    <span className="block whitespace-nowrap text-xs text-air-soft sm:text-sm">{SITE.whatsappText}</span>
                  </span>
                </a>
                <a href={SITE.linkedin} target="_blank" rel="noopener noreferrer" className={half}>
                  <span aria-hidden="true" className="key key-small mb-0.5 flex h-10 w-11 shrink-0 items-center justify-center rounded-xl" style={LINKEDIN}><LinkedInLogo className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold">LinkedIn</span>
                    <span className="block text-xs text-air-soft sm:text-sm">{SITE.linkedin.split("/").pop()}</span>
                  </span>
                </a>
              </div>
              <a href={`mailto:${SITE.email}`} className={box + "flex items-center gap-3 px-3"}>
                <Pic name="mail" className="h-11 w-11 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold">Email</span>
                  <span className="block text-xs text-air-soft [overflow-wrap:anywhere] sm:text-sm">{SITE.email}</span>
                </span>
              </a>
            </div>
          </div>
          <div id="kontak" className="scroll-mt-18! p-4 md:p-8">
            <Fold open={open} label={t("Kirim pertanyaan", "Send a question")}>
            {/* until sign-up opens this is the end of the page, so it answers the headline at the top */}
            {open ? <h3 className="text-lg">{t("Kirim pertanyaan", "Send a question")}</h3> : <h3 className="text-3xl tracking-[-0.02em] sm:text-4xl">{t("Siap check-in?", "Ready to check in?")}</h3>}
            <p className="mb-5 mt-1.5 text-sm text-stone-600">
              {open ? t("Saya balas lewat email atau WhatsApp.", "I'll reply by email or WhatsApp.") : t("Tinggalkan email, saya kabari begitu pendaftaran dibuka.", "Leave your email and I'll tell you when sign-up opens.")}
            </p>
            <ContactForm open={open} />
            </Fold>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
