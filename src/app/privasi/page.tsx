import { Suspense } from "react";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { getT, titled } from "@/lib/i18n";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

export const generateMetadata = async () => ({
  ...(await titled("Kebijakan privasi", "Privacy policy")),
  robots: { index: SITE.legal.final, follow: true },
  alternates: { canonical: `${SITE_URL}/privasi` },
});

export default function PrivacyPage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const { t, lang } = await getT(false);
  return (
    <LegalPage
      lang={lang}
      t={t}
      title={t("Kebijakan privasi", "Privacy policy")}
      intro={t(
        "Kozin menyimpan data pemilik kos dan penghuninya, termasuk foto KTP. Halaman ini menjelaskan data apa yang disimpan, untuk apa, siapa yang bisa melihatnya, dan kapan dihapus. Acuannya UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP) dan peraturan pelaksananya, PP No. 33 Tahun 2026.",
        "Kozin stores data about kos owners and their tenants, including KTP photos. This page explains what is stored, why, who can see it and when it is deleted. It follows Indonesia's Personal Data Protection Law, No. 27 of 2022 (PDP Law), and its implementing Government Regulation 33 of 2026.",
      )}
      sections={sections(t)}
    />
  );
}

// Every statement here must match what the app does. Change the app's data
// handling (storage, services, retention) and this page together.
function sections(t: T): LegalSection[] {
  const who = SITE.legal.name || SITE.founder;
  return [
    {
      title: t("Siapa yang bertanggung jawab", "Who is responsible"),
      body: [
        t(
          `Kozin dikelola oleh ${who}${SITE.legal.address ? `, ${SITE.legal.address}` : ""}. Kontak: ${SITE.email}.`,
          `Kozin is run by ${who}${SITE.legal.address ? `, ${SITE.legal.address}` : ""}. Contact: ${SITE.email}.`,
        ),
        [
          t(
            "Data penghuni: pemilik kos adalah pengendali data. Pemilik kos menentukan data apa yang diminta dan untuk apa. Kozin memprosesnya atas perintah pemilik kos.",
            "Tenant data: the kos owner is the data controller and decides what is asked for and why. Kozin processes it on the owner's instructions.",
          ),
          t(
            "Data akun pemilik kos, staf, dan daftar tunggu: Kozin adalah pengendali data. Selama Anda menunggu akses dibuka, Kozin melihat nama, email, nama properti, dan jumlah kamar atau rumah Anda.",
            "Account data of owners and staff, and the waitlist: Kozin is the data controller. While you wait for access, Kozin sees your name, email, property name and number of rooms or houses.",
          ),
        ],
      ],
    },
    {
      title: t("Data yang disimpan", "What is stored"),
      body: [
        [
          t("Pemilik kos dan staf: nama, email, kata sandi (disimpan dalam bentuk teracak, tidak bisa kami baca), peran, dan tanda tangan kalau pemilik menambahkannya untuk kwitansi.", "Owners and staff: name, email, password (stored scrambled; we can't read it), role, and a signature if the owner adds one for receipts."),
          t("Riwayat perubahan oleh staf: siapa, kapan, dan data apa yang diubah, termasuk nama penghuni dan jumlah uangnya. Hanya terlihat oleh pemilik dan disimpan paling lama setahun.", "A record of what staff changed: who, when and which data, including the tenant's name and the amount. Only the owner sees it, and it is kept for a year at most."),
          t("Login dua langkah, kalau dinyalakan: nama HP yang didaftarkan dan kunci untuk memeriksa kodenya.", "Two-step sign-in, if switched on: the name of each registered phone and the key used to check its codes."),
          t("Kos: nama, alamat, lokasi, harga kamar, rekening untuk pembayaran sewa, serta nama dan nomor penjaga.", "The kos: name, address, location, room prices, the account for rent payments, and the caretaker's name and number."),
          t("Untuk pesan ke penghuni, kalau pemilik mengisinya: nama dan kata sandi WiFi, kode gerbang, tautan grup WhatsApp, dan foto kos.", "For messages to tenants, if the owner fills them in: WiFi name and password, gate code, WhatsApp group link and photos of the kos."),
          t("Penghuni: nama, nomor WhatsApp, pekerjaan, kontak darurat, catatan, kamar, tanggal masuk dan keluar, serta kendaraan dan nomor platnya (kalau dicatat).", "Tenants: name, WhatsApp number, occupation, emergency contact, notes, room, move-in and move-out dates, and vehicles with their plate numbers (if noted)."),
          t("Tamu menginap dan kerabat penghuni: tanggal, jumlah malam atau hari, jumlah orang, dan catatan pemilik kalau diisi. Nama dan KTP tamu tidak diminta.", "Overnight guests and tenants' relatives: dates, number of nights or days, number of people, and the owner's note if there is one. Guests' names and KTP are not asked for."),
          t("Tamu sewa harian, kalau pemilik kos menyalakannya: nama, nomor WhatsApp, kamar, tanggal, pembayaran, dan foto KTP kalau diunggah.", "Guests by the day, if the kos owner switches this on: name, WhatsApp number, room, dates, payment and an ID photo if one is uploaded."),
          t("Dokumen penghuni yang diminta pemilik kos: foto KTP, dan untuk pasutri juga KTP suami serta buku nikah atau KK.", "Tenant documents the owner asks for: a KTP photo and, for couples, the husband's KTP and a marriage book or family card."),
          t("Kontrak digital, kalau pemilik kos memakainya: isi kontrak, nama, tanda tangan kedua pihak, waktu tanda tangan, dan PDF bermeterai kalau diunggah.", "Digital contracts, if the owner uses them: the text, names, both signatures, when they were signed, and the PDF with e-meterai if uploaded."),
          t("Foto kamar saat penghuni masuk dan keluar, kalau pemilik atau penjaga mengambilnya: fotonya, nama tempatnya, tanggalnya, dan siapa yang memfoto. Lokasi di dalam foto dibuang.", "Photos of a room when a tenant moves in and out, if the owner or caretaker takes them: the photo, the spot, the date and who took it. Any location inside the photo is removed."),
          t("Laporan kerusakan dari penghuni lewat QR kamar, kalau pemilik menyalakannya: jenis masalah, tulisannya, dan foto kalau ada. Fotonya dihapus setelah tugasnya selesai lebih dari 90 hari, begitu ada tugas lain yang diperbarui.", "Damage reports tenants send from a room's QR code, if the owner switches this on: the kind of problem, what they wrote and a photo if they add one. Photos are removed once the task has been done for over 90 days, the next time any task is updated."),
          t("Serah terima rumah (kontrakan): kondisi, angka meteran, jumlah kunci, dan jumlah orang yang tinggal.", "House handovers (rental houses): condition, meter readings, number of keys and how many people live there."),
          t("Uang: tagihan, pembayaran, bukti transfer, deposit, dan biaya operasional.", "Money: bills, payments, transfer receipts, deposits and operating costs."),
          t("Daftar tunggu: nama, email, nomor WhatsApp (kalau diisi), nama kos, jumlah kamar, dan pertanyaan yang Anda tulis.", "Waitlist: name, email, WhatsApp number (if given), kos name, number of rooms, and any question you write."),
          t("Pengunjung: negara asal kunjungan dan bahasa perangkat dipakai untuk memilih bahasa pertama. Keduanya tidak disimpan.", "Visitors: the country you visit from and your device's language are used to choose the first language. Neither is stored."),
        ],
      ],
    },
    {
      title: t("Untuk apa dan atas dasar apa", "Why, and on what basis"),
      body: [
        [
          t("Menjalankan sewa: mencatat penghuni, membuat tagihan, mengingatkan pembayaran, dan mengurus deposit (pelaksanaan perjanjian).", "Running the tenancy: recording tenants, making bills, sending reminders and handling deposits (performance of a contract)."),
          t("Memeriksa identitas penghuni sebelum masuk (persetujuan penghuni, yang diminta oleh pemilik kos).", "Checking a tenant's identity before move-in (the tenant's consent, collected by the kos owner)."),
          t("Menjaga aplikasi tetap aman dan memperbaiki gangguan (kepentingan yang sah).", "Keeping the app secure and fixing faults (legitimate interest)."),
          t("Memberi kabar pendaftaran kepada daftar tunggu (persetujuan Anda).", "Telling the waitlist when sign-up opens (your consent)."),
        ],
        t("Data tidak dijual dan tidak dipakai untuk iklan.", "Data is not sold and not used for advertising."),
      ],
    },
    {
      title: t("Siapa yang bisa melihat", "Who can see it"),
      body: [
        [
          t("Pemilik kos melihat semua data kosnya.", "Kos owners see all the data of their kos."),
          t("Staf melihat kamar dan penghuni, tetapi tidak bisa membuka dokumen KTP dan kontrak. Tagihan dan pembayaran hanya terlihat oleh staf yang diizinkan pemilik.", "Staff see rooms and tenants, but can't open KTP documents or contracts. Only staff the owner allows can see bills and payments."),
          t("Pengelola Kozin punya akses teknis ke database dan hanya memakainya untuk memperbaiki gangguan, membuat cadangan, atau memenuhi permintaan Anda.", "Kozin's operator has technical access to the database and uses it only to fix faults, make backups or carry out your request."),
          t("Pihak berwenang, kalau diwajibkan oleh hukum.", "Authorities, where the law requires it."),
        ],
      ],
    },
    {
      title: t("Layanan yang kami pakai, dan data di luar negeri", "Services we use, and data abroad"),
      body: [
        t("Sebagian data diproses di luar Indonesia oleh penyedia berikut:", "Some data is processed outside Indonesia by these providers:"),
        [
          t("Supabase (Singapura): database, login, dan penyimpanan dokumen.", "Supabase (Singapore): database, sign-in and document storage."),
          t("Netlify (Amerika Serikat): menjalankan aplikasi.", "Netlify (United States): runs the app."),
          t("Resend: mengirim email, misalnya peringatan harian dan atur ulang kata sandi.", "Resend: sends email, such as the daily alert and password resets."),
          t("Google: hanya kalau Anda memilih masuk dengan Google. Kozin menerima nama, email, dan foto profil Anda.", "Google: only if you choose to sign in with Google. Kozin receives your name, email and profile picture."),
          t("ImprovMX dan Gmail: menerima email yang dikirim ke alamat kozin.id.", "ImprovMX and Gmail: receive email sent to kozin.id addresses."),
          t("Midtrans (Indonesia): memproses pembayaran langganan Kozin oleh pemilik kos. Data penghuni tidak dikirim ke Midtrans.", "Midtrans (Indonesia): processes kos owners' payments for Kozin plans. No tenant data is sent to Midtrans."),
          t("Sentry (Jerman): laporan kesalahan, tanpa rekaman layar, isi formulir, atau identitas pengguna.", "Sentry (Germany): error reports, without screen recordings, form contents or user identity."),
          t("GitHub: cadangan data yang sudah dienkripsi.", "GitHub: encrypted data backups."),
          t("Cloudflare: jumlah pengunjung halaman depan, tanpa cookie.", "Cloudflare: visitor counts for the public home page, without cookies."),
        ],
        t("Pesan WhatsApp dikirim dari WhatsApp Anda sendiri. Kebijakan WhatsApp berlaku untuk pesan itu.", "WhatsApp messages are sent from your own WhatsApp. WhatsApp's policy applies to them."),
      ],
    },
    {
      title: t("Berapa lama disimpan", "How long it is kept"),
      body: [
        [
          t("Foto KTP, KK, dan buku nikah: dijadwalkan terhapus 3 bulan setelah penghuni atau tamu harian keluar. Penghapusan berjalan saat pemilik kos membuka Dashboard sesudah tanggal itu.", "KTP, family card and marriage book photos: scheduled for deletion 3 months after the tenant or day guest leaves. Deletion runs when the kos owner next opens the Dashboard after that date."),
          t("Foto kamar saat masuk dan keluar: tersimpan sampai pemilik menghapusnya.", "Move-in and move-out photos of a room: kept until the owner deletes them."),
          t("File backup yang diunduh pemilik ada di perangkat pemilik. Kozin tidak bisa menghapus isinya, termasuk foto KTP kalau pemilik menyertakannya.", "A backup file the owner downloads is on the owner's own device. Kozin can't delete what is in it, including KTP photos if the owner included them."),
          t("Kontrak digital: disimpan bersama data sewa. Tautan untuk penghuni berlaku 14 hari, dan 30 hari setelah ditandatangani atau diberi e-meterai.", "Digital contracts: kept with the tenancy records. The tenant's link works for 14 days, and for 30 days after signing or adding e-meterai."),
          t("Data sewa dan pembayaran: selama akun kos aktif, untuk pembukuan.", "Tenancy and payment records: while the kos account is active, for bookkeeping."),
          t("Cadangan terenkripsi: bisa masih memuat data yang sudah dihapus dari aplikasi, sampai cadangan itu ikut dihapus.", "Encrypted backups: may still hold data already deleted from the app, until the backup itself is deleted."),
          t("Akun pemilik kos dan staf: selama akun aktif. Kalau pemilik menghapus akunnya lewat Akun saya, semua data, foto, dan login kos itu dihapus 14 hari kemudian. Catatan pembayaran langganan bisa disimpan lebih lama untuk pembukuan dan pajak.", "Owner and staff accounts: while the account is active. If the owner deletes the account under My account, all of that kos's data, photos and logins are deleted 14 days later. Subscription payment records may be kept longer for bookkeeping and tax."),
          t("Daftar tunggu: sampai Anda minta dihapus.", "Waitlist: until you ask us to delete it."),
        ],
      ],
    },
    {
      title: t("Cara kami melindunginya", "How it is protected"),
      body: [
        [
          t("Semua koneksi memakai HTTPS.", "All connections use HTTPS."),
          t("Database memeriksa hak akses pada setiap tabel, bukan hanya di tampilan aplikasi.", "The database checks access rights on every table, not only in the app's screens."),
          t("Dokumen identitas ada di penyimpanan privat dan tidak punya alamat publik.", "Identity documents are in private storage and have no public address."),
          t("Cadangan data dienkripsi sebelum disimpan.", "Backups are encrypted before they are stored."),
        ],
        t("Tidak ada sistem yang sepenuhnya bebas risiko.", "No system is completely free of risk."),
      ],
    },
    {
      title: t("Kalau terjadi kebocoran data", "If there is a data breach"),
      body: [
        t(
          "Kami memberi tahu pemilik kos yang terdampak secepatnya, dan memberi pemberitahuan tertulis kepada orang yang datanya terdampak serta lembaga yang berwenang paling lambat 3 × 24 jam, sesuai UU PDP. Untuk data penghuni, kami membantu pemilik kos melakukannya.",
          "We tell affected kos owners as soon as possible, and give written notice to the people affected and the competent authority within 72 hours, as the PDP Law requires. For tenant data, we help the kos owner do this.",
        ),
      ],
    },
    {
      title: t("Hak Anda", "Your rights"),
      body: [
        t("Anda bisa meminta untuk:", "You can ask to:"),
        [
          t("melihat dan mendapat salinan data Anda;", "see and get a copy of your data;"),
          t("memperbaiki data yang salah;", "correct data that is wrong;"),
          t("menghapus data atau menghentikan pemrosesannya;", "delete your data or stop its processing;"),
          t("menarik persetujuan yang pernah Anda berikan.", "withdraw consent you have given."),
        ],
        t(
          `Penghuni kos: hubungi pemilik kos Anda dulu, atau tulis ke ${SITE.email} dan kami teruskan. Pemilik kos, staf, dan daftar tunggu: tulis ke ${SITE.email}. Sebagian catatan bisa tetap disimpan kalau hukum mewajibkannya.`,
          `Tenants: contact your kos owner first, or write to ${SITE.email} and we'll pass it on. Owners, staff and waitlist: write to ${SITE.email}. Some records may be kept where the law requires it.`,
        ),
      ],
    },
    {
      title: t("Cookie", "Cookies"),
      body: [t("Kozin hanya memakai cookie yang diperlukan agar Anda tetap masuk dan pilihan bahasa serta tampilan tersimpan.", "Kozin only uses the cookies needed to keep you signed in and remember your language and theme.")],
    },
    {
      title: t("Perubahan", "Changes"),
      body: [t("Kalau kebijakan ini berubah, tanggal versi di atas ikut berubah. Perubahan penting kami kabarkan lewat email kepada pemilik kos sebelum berlaku.", "If this policy changes, the version date above changes too. We email kos owners about important changes before they apply.")],
    },
  ];
}
