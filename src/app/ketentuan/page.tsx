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
  const { t, lang } = await getT();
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
          t("tidak memakai data itu untuk hal lain, dan memenuhi permintaan penghuni atas datanya.", "don't use it for anything else, and answer tenants' requests about their data."),
        ],
        t("Kozin memproses data itu hanya untuk menjalankan layanan, seperti dijelaskan di Kebijakan privasi.", "Kozin processes that data only to run the service, as the Privacy policy explains."),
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
      title: t("Bantuan", "Support"),
      body: [
        t(
          `Kami membantu lewat email ${SITE.email} dan WhatsApp ${SITE.whatsappText}. Kami tidak akan pernah meminta kata sandi Anda.`,
          `We help by email at ${SITE.email} and on WhatsApp at ${SITE.whatsappText}. We will never ask for your password.`,
        ),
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
          `Anda bisa berhenti kapan saja dan meminta salinan atau penghapusan data lewat ${SITE.email}. Kami bisa menutup akun yang melanggar ketentuan ini, dengan pemberitahuan dan kesempatan mengambil data, kecuali kalau hukum melarangnya.`,
          `You can stop at any time and ask for a copy or deletion of your data at ${SITE.email}. We can close accounts that break these terms, with notice and a chance to take your data, unless the law forbids it.`,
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
