import { Suspense } from "react";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { getT, titled } from "@/lib/i18n";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

export const generateMetadata = async () => ({
  ...(await titled("Ketentuan layanan", "Terms of service")),
  robots: { index: SITE.legal.final, follow: true },
  alternates: { canonical: `${SITE_URL}/ketentuan` },
});

export default function TermsPage() {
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
      title={t("Ketentuan layanan", "Terms of service")}
      intro={t(
        "Ketentuan ini berlaku antara Anda, pemilik kos yang memakai Kozin, dan pengelola Kozin. Dengan membuat akun atau membayar, Anda menyetujuinya.",
        "These terms apply between you, a kos owner using Kozin, and Kozin's operator. By creating an account or paying, you agree to them.",
      )}
      sections={sections(t)}
    />
  );
}

function sections(t: T): LegalSection[] {
  const who = SITE.legal.name || SITE.founder;
  return [
    {
      title: t("Layanan", "The service"),
      body: [
        t(
          `Kozin adalah aplikasi berbasis web untuk mencatat kamar, penghuni, tagihan, dan biaya kos, dikelola oleh ${who}. Kozin bukan pihak dalam perjanjian sewa antara Anda dan penghuni.`,
          `Kozin is a web app for recording a kos's rooms, tenants, bills and costs, run by ${who}. Kozin is not a party to the rental agreement between you and your tenants.`,
        ),
        t("Fitur yang ditandai \u201cSegera\u201d belum tersedia dan bukan bagian dari layanan sampai dibuka.", "Features marked \u201cComing soon\u201d aren't available yet and aren't part of the service until they open."),
      ],
    },
    {
      title: t("Hak pakai", "Your right to use Kozin"),
      body: [
        t(
          "Selama akun Anda aktif, Anda boleh memakai Kozin untuk mengelola kos Anda sendiri. Hak ini tidak eksklusif dan tidak bisa dipindahkan. Anda tidak boleh:",
          "While your account is active you may use Kozin to run your own kos. This right is non-exclusive and can't be transferred. You may not:",
        ),
        [
          t("menyalin, mengubah, atau membongkar perangkat lunaknya, atau membuat produk turunan darinya;", "copy, change or reverse engineer the software, or build products from it;"),
          t("menjual atau menyewakan akses kepada orang lain.", "sell or rent out access to others."),
        ],
        t("Perangkat lunak, nama, logo, dan tampilan Kozin adalah milik pengelola Kozin. Data yang Anda masukkan tetap milik Anda.", "The software, name, logo and design belong to Kozin's operator. The data you enter stays yours."),
      ],
    },
    {
      title: t("Akun", "Your account"),
      body: [
        [
          t("Anda berusia minimal 18 tahun dan berhak mengelola kos yang Anda daftarkan.", "You are at least 18 and entitled to manage the kos you register."),
          t("Jaga kata sandi Anda. Jangan pakai satu akun bersama-sama.", "Keep your password safe. Don't share one account."),
          t("Anda bertanggung jawab atas akun staf yang Anda beri akses.", "You are responsible for the staff accounts you give access to."),
        ],
      ],
    },
    {
      title: t("Data penghuni Anda", "Your tenants' data"),
      body: [
        t("Anda adalah pengendali data penghuni Anda menurut UU PDP. Karena itu, Anda:", "Under the PDP Law you are the controller of your tenants' data. So you:"),
        [
          t("memberi tahu penghuni bahwa datanya disimpan di Kozin dan meminta persetujuan sebelum mengunggah KTP, KK, atau buku nikah;", "tell tenants their data is stored in Kozin and get consent before uploading a KTP, family card or marriage book;"),
          t("hanya meminta data yang memang diperlukan;", "only ask for data you actually need;"),
          t("meminta persetujuan orang tua atau wali kalau penghuni masih anak menurut hukum;", "get a parent's or guardian's consent if a tenant is legally a child;"),
          t("tidak memakai data itu untuk hal lain, dan memenuhi permintaan penghuni atas datanya.", "don't use it for anything else, and answer tenants' requests about their data."),
        ],
        t("Kozin memproses data itu hanya untuk menjalankan layanan, seperti dijelaskan di Kebijakan privasi.", "Kozin processes that data only to run the service, as the Privacy policy explains."),
      ],
    },
    // PP 33/2026 article 14 lists what this agreement must cover. Each line
    // has to stay true for the app.
    {
      title: t("Perjanjian pemrosesan data", "Data processing agreement"),
      body: [
        t(
          "Bagian ini adalah perjanjian antara Anda sebagai pengendali dan Kozin sebagai prosesor data penghuni, sesuai UU PDP dan PP No. 33 Tahun 2026.",
          "This section is the agreement between you as controller and Kozin as processor of your tenants' data, under the PDP Law and Government Regulation 33 of 2026.",
        ),
        [
          t("Cakupan dan tujuan: menyimpan, menampilkan, menghitung, mencadangkan, dan menghapus data untuk pengelolaan kos Anda, secara elektronik.", "Scope and purpose: storing, showing, calculating, backing up and deleting data electronically so you can manage your kos."),
          t("Data dan orangnya: data penghuni, kontak darurat, dan penjaga, sesuai daftar di Kebijakan privasi.", "Data and people: tenants, emergency contacts and caretakers, as listed in the Privacy policy."),
          t("Jangka waktu: selama akun kos aktif. Setelah Anda berhenti, data dihapus atau disalin untuk Anda atas permintaan Anda.", "Period: while the kos account is active. After you stop, we delete the data or give you a copy, at your request."),
          t("Perintah: Kozin hanya memproses data sesuai pemakaian Anda di aplikasi dan permintaan tertulis Anda, dan menjaga kerahasiaannya.", "Instructions: Kozin only processes data as you use the app and as you ask in writing, and keeps it confidential."),
          t("Prosesor lain: Anda menyetujui penyedia yang tercantum di Kebijakan privasi. Penyedia baru yang menangani data penghuni kami kabarkan lewat email minimal 14 hari sebelumnya. Kalau tidak setuju, Anda bisa berhenti sebelum tanggal itu.", "Other processors: you agree to the providers named in the Privacy policy. We email you at least 14 days before a new provider handles tenant data. If you don't agree, you can stop before then."),
          t("Kebocoran: kami melaporkannya kepada Anda pada kesempatan pertama, dengan data yang terungkap, waktu dan caranya, serta penanganannya, supaya Anda bisa memberi tahu penghuni dan lembaga berwenang dalam 3 × 24 jam.", "Breaches: we report them to you at the first opportunity, with what was exposed, when and how, and what is being done, so you can tell tenants and the authority within 3 × 24 hours."),
          t("Pengawasan: Anda bisa meminta penjelasan tertulis tentang cara kami melindungi dan memproses data Anda.", "Oversight: you can ask for a written explanation of how we protect and process your data."),
          t(`Narahubung kami: ${who}, ${SITE.email}. Narahubung Anda: pemilik akun kos. Sengketa diselesaikan seperti di bagian Hukum dan penyelesaian masalah.`, `Our contact: ${who}, ${SITE.email}. Yours: the owner of the kos account. Disputes are settled as described under Law and disputes.`),
        ],
      ],
    },
    {
      title: t("Pemakaian yang tidak boleh", "What isn't allowed"),
      body: [
        [
          t("Memakai Kozin untuk hal yang melanggar hukum, penipuan, atau mengganggu orang lain.", "Using Kozin for anything unlawful, for fraud or to harass people."),
          t("Mengunggah dokumen milik orang lain tanpa hak.", "Uploading other people's documents without the right to."),
          t("Mencoba membuka data kos lain atau mengganggu sistem.", "Trying to open another kos's data or disrupt the system."),
        ],
      ],
    },
    {
      title: t("Tagihan, denda, dan deposit", "Bills, late fees and deposits"),
      body: [
        t(
          "Kozin menghitung berdasarkan angka dan aturan yang Anda isi. Periksa tagihan, denda, dan potongan deposit sebelum mengirimnya ke penghuni. Keputusan menagih denda atau mengakhiri sewa ada pada Anda, dan harus sesuai perjanjian sewa serta hukum yang berlaku.",
          "Kozin calculates from the numbers and rules you enter. Check bills, late fees and deposit deductions before sending them to a tenant. Charging a fee or ending a stay is your decision, and must follow your rental agreement and the law.",
        ),
      ],
    },
    {
      title: t("Harga dan langganan", "Prices and subscription"),
      body: [
        [
          t("Isi dan harga tiap paket ada di halaman depan Kozin. Semua harga dan pembayaran memakai Rupiah (IDR).", "What each plan includes and costs is on Kozin's home page. All prices and payments are in Indonesian Rupiah (IDR)."),
          t("Anda membayar di muka untuk 1 bulan atau 1 tahun, lewat jendela pembayaran Midtrans di situs Kozin. Kozin tidak menyimpan data kartu atau rekening yang Anda pakai untuk membayar.", "You pay ahead for 1 month or 1 year, in Midtrans' payment window on Kozin's site. Kozin doesn't store the card or account details you pay with."),
          t("Paket aktif setelah Midtrans memastikan pembayaran berhasil. Tidak ada barang yang dikirim.", "Your plan starts once Midtrans confirms the payment. Nothing is shipped."),
          t("Langganan tidak diperpanjang otomatis. Anda memilih sendiri kapan membayar lagi.", "Subscriptions don't renew by themselves. You choose when to pay again."),
          t("Kalau ada salah harga yang jelas, kami bisa membatalkan pesanan dan mengembalikan seluruh uangnya.", "If a price is clearly a mistake, we may cancel the order and return all of the money."),
          t("Masa coba tidak membutuhkan kartu kredit dan tidak berubah menjadi langganan berbayar tanpa persetujuan Anda.", "Trials need no credit card and never turn into a paid subscription without your agreement."),
          t("Kalau langganan berakhir, akun menjadi hanya-baca. Data tetap bisa dilihat.", "When a subscription ends, the account becomes read-only. You can still see your data."),
          t("Perubahan harga kami kabarkan minimal 30 hari sebelumnya dan berlaku mulai periode berikutnya.", "We announce price changes at least 30 days ahead, and they apply from your next period."),
          t("Pembatalan dan pengembalian uang mengikuti Kebijakan pengembalian dana, yang merupakan bagian dari ketentuan ini.", "Cancellations and refunds follow the Refund policy, which is part of these terms."),
        ],
      ],
    },
    {
      id: "pengaduan", // Permendag 19/2026 art. 13: the ministry's contact, linked from every public footer
      title: t("Bantuan dan pengaduan", "Support and complaints"),
      body: [
        t(
          `Kami membantu lewat email ${SITE.email} dan WhatsApp ${SITE.whatsappText}. Kami tidak akan pernah meminta kata sandi Anda.`,
          `We help by email at ${SITE.email} and on WhatsApp at ${SITE.whatsappText}. We will never ask for your password.`,
        ),
        [
          t("Cara mengadu: tulis apa yang terjadi, kapan, dan nomor pembayaran kalau ada. Pengaduan ditangani langsung oleh pengelola Kozin.", "To complain: write what happened, when, and the payment number if there is one. Kozin's operator handles complaints personally."),
          t(`Kami menjawab dalam ${SITE.complaint.replyDays} hari kerja dan memberi solusi atau keputusan dalam ${SITE.complaint.solveDays} hari kerja.`, `We answer within ${SITE.complaint.replyDays} working days and give a solution or decision within ${SITE.complaint.solveDays} working days.`),
          t(`Kalau belum puas, Anda bisa menghubungi Direktorat Jenderal Perlindungan Konsumen dan Tertib Niaga, Kementerian Perdagangan RI: WhatsApp ${SITE.consumerDesk.whatsappText}, ${SITE.consumerDesk.email}.`, `If you're still not satisfied, contact the Directorate General of Consumer Protection and Trade Compliance at the Ministry of Trade: WhatsApp ${SITE.consumerDesk.whatsappText}, ${SITE.consumerDesk.email}.`),
        ],
      ],
    },
    {
      title: t("Keamanan", "Security"),
      body: [
        t(
          "Kami mengambil langkah yang wajar untuk melindungi data dan mencegah akses tanpa izin. Cara kami menyimpan dan memakai data ada di Kebijakan privasi. Beri tahu kami segera kalau Anda menduga akun Anda dipakai orang lain.",
          "We take reasonable steps to protect data and prevent unauthorised access. The Privacy policy explains how we store and use data. Tell us right away if you think someone else is using your account.",
        ),
      ],
    },
    {
      title: t("Ketersediaan dan cadangan", "Availability and backups"),
      body: [
        t(
          "Kami berusaha menjaga Kozin tetap berjalan, tetapi tidak menjamin selalu tersedia tanpa gangguan. Simpan salinan sendiri untuk catatan penting, misalnya dengan mengunduh laporan.",
          "We work to keep Kozin running but don't guarantee it will always be available. Keep your own copy of important records, for example by downloading reports.",
        ),
      ],
    },
    {
      title: t("Batas tanggung jawab", "Limits of liability"),
      body: [
        t(
          "Sejauh diizinkan hukum, tanggung jawab Kozin atas kerugian dibatasi sebesar biaya yang Anda bayar kepada Kozin dalam 12 bulan terakhir. Batas ini tidak berlaku untuk kesengajaan, kelalaian berat, atau kewajiban yang menurut hukum tidak bisa dibatasi, termasuk kewajiban dalam UU PDP.",
          "As far as the law allows, Kozin's liability for loss is limited to the fees you paid Kozin in the last 12 months. The limit doesn't apply to intent, gross negligence, or duties the law doesn't allow to be limited, including those in the PDP Law.",
        ),
      ],
    },
    {
      title: t("Tuntutan karena pelanggaran Anda", "Claims caused by your breach"),
      body: [
        t(
          "Kalau pihak lain menuntut Kozin karena Anda melanggar ketentuan ini atau mengunggah data tanpa hak, Anda menanggung kerugian yang terbukti timbul dari pelanggaran itu.",
          "If someone makes a claim against Kozin because you broke these terms or uploaded data without the right to, you cover the proven loss caused by that breach.",
        ),
      ],
    },
    {
      title: t("Berhenti memakai Kozin", "Ending your use"),
      body: [
        t(
          `Anda bisa berhenti kapan saja. Kalau tombolnya tersedia, pemilik bisa menghapus akunnya sendiri di Akun saya: data dihapus 14 hari kemudian, dan sampai hari itu bisa dibatalkan serta diunduh salinannya. Permintaan salinan atau penghapusan juga bisa lewat ${SITE.email}. Kami bisa menutup akun yang melanggar ketentuan ini, dengan pemberitahuan dan kesempatan mengambil data, kecuali kalau hukum melarangnya. Kalau Kozin tutup, kami kabari Anda minimal 60 hari sebelumnya, dan Anda bisa minta salinan data Anda.`,
          `You can stop at any time. Where the button is available, owners can delete their own account under My account: the data goes 14 days later, and until then they can cancel or download a copy. You can also ask for a copy or deletion at ${SITE.email}. We can close accounts that break these terms, with notice and a chance to take your data, unless the law forbids it. If Kozin shuts down, we'll tell you at least 60 days ahead, and you can ask for a copy of your data.`,
        ),
      ],
    },
    {
      title: t("Perubahan ketentuan", "Changes to these terms"),
      body: [t("Perubahan penting kami kabarkan lewat email minimal 14 hari sebelum berlaku.", "We email you about important changes at least 14 days before they apply.")],
    },
    {
      title: t("Hukum dan penyelesaian masalah", "Law and disputes"),
      body: [
        t(
          `Ketentuan ini mengikuti hukum Indonesia. Kalau ada masalah, tulis dulu ke ${SITE.email} supaya diselesaikan secara musyawarah. Kalau tidak tercapai, diselesaikan lewat jalur hukum yang berlaku di Indonesia. Kalau terjemahan berbeda, versi bahasa Indonesia yang berlaku.`,
          `Indonesian law applies. If there's a problem, write to ${SITE.email} first so we can settle it together. If that fails, it goes through the legal channels available in Indonesia. If translations differ, the Indonesian version prevails.`,
        ),
      ],
    },
    {
      title: t("Kontak", "Contact"),
      body: [
        [
          t(`Pengelola: ${who}`, `Operator: ${who}`),
          ...(SITE.legal.address ? [t(`Alamat: ${SITE.legal.address}`, `Address: ${SITE.legal.address}`)] : []),
          `Email: ${SITE.email}`,
          `WhatsApp: ${SITE.whatsappText}`,
        ],
      ],
    },
  ];
}
