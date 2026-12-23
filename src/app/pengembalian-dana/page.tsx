import { Suspense } from "react";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { getT, titled } from "@/lib/i18n";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

export const generateMetadata = async () => ({
  ...(await titled("Kebijakan pengembalian dana", "Refund policy")),
  robots: { index: SITE.legal.final, follow: true },
  alternates: { canonical: `${SITE_URL}/pengembalian-dana` },
});

export default function RefundPage() {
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
      title={t("Kebijakan pengembalian dana", "Refund policy")}
      intro={t(
        "Kebijakan ini berlaku untuk pembayaran langganan Kozin (Basic, Pro, dan Juragan). Sewa kos dibayar penghuni langsung ke pemilik kos dan tidak diatur di sini.",
        "This policy covers payments for Kozin plans (Basic, Pro and Juragan). Kos rent is paid by tenants straight to the kos owner and isn't covered here.",
      )}
      sections={sections(t)}
    />
  );
}

// The numbers live in SITE.refund (src/lib/site.ts).
function sections(t: T): LegalSection[] {
  const { days, replyDays, payoutDays } = SITE.refund;
  return [
    {
      title: t("Kapan uang Anda kembali", "When you get your money back"),
      body: [
        [
          t(
            `Pembayaran pertama: uang kembali penuh kalau Anda memintanya dalam ${days} hari sejak membayar, tanpa perlu alasan.`,
            `First payment: a full refund if you ask within ${days} days of paying, no reason needed.`,
          ),
          t("Terbayar dua kali atau kelebihan bayar: kelebihannya kembali penuh.", "Paid twice or too much: the extra comes back in full."),
          t("Sudah membayar tetapi paket tidak aktif dan tidak bisa kami perbaiki: kembali penuh.", "Paid, but the plan didn't start and we can't fix it: a full refund."),
          t(
            "Layanan tidak bisa dipakai karena kesalahan kami dan tidak kami perbaiki: biaya untuk sisa masa yang sudah dibayar kembali.",
            "The service can't be used because of our fault and we don't fix it: we refund the rest of the period you paid for.",
          ),
        ],
      ],
    },
    {
      title: t("Kapan tidak ada pengembalian", "When there is no refund"),
      body: [
        [
          t(
            `Anda berhenti di tengah masa berlangganan setelah ${days} hari itu lewat, atau setelah memperpanjang. Paket tetap bisa dipakai sampai masa berlakunya habis.`,
            `You stop partway through after those ${days} days, or after renewing. You can keep using the plan until it ends.`,
          ),
          t("Akun ditutup karena melanggar Ketentuan layanan.", "Your account was closed for breaking the Terms of service."),
        ],
        t("Hak Anda menurut hukum perlindungan konsumen Indonesia tetap berlaku.", "Your rights under Indonesian consumer protection law still apply."),
      ],
    },
    {
      title: t("Pengembalian produk", "Returning products"),
      body: [
        t("Kozin adalah layanan digital. Tidak ada barang yang dikirim, jadi tidak ada barang yang perlu dikembalikan.", "Kozin is a digital service. Nothing is shipped, so there is nothing to return."),
      ],
    },
    {
      title: t("Ganti paket", "Switching plans"),
      body: [
        t("Ganti paket tidak menghanguskan sisa hari Anda. Sisa hari dihitung ulang sesuai harga paket yang baru.", "Switching plans doesn't lose your remaining days. They are converted by the new plan's price."),
      ],
    },
    {
      title: t("Cara meminta", "How to ask"),
      body: [
        t(
          `Kirim pesan ke ${SITE.email} atau WhatsApp ${SITE.whatsappText}, dengan nomor pembayaran (diawali KZN-, ada di menu Langganan) dan alasannya kalau ada. Jangan kirim kata sandi atau PIN.`,
          `Write to ${SITE.email} or WhatsApp ${SITE.whatsappText} with your payment number (it starts with KZN- and is on the Subscription page) and a reason if there is one. Never send a password or PIN.`,
        ),
      ],
    },
    {
      title: t("Berapa lama", "How long it takes"),
      body: [
        [
          t(`Kami menjawab dalam ${replyDays} hari kerja.`, `We answer within ${replyDays} working days.`),
          t(
            `Setelah disetujui, uang kami kirim dalam ${payoutDays} hari kerja, dalam Rupiah, tanpa potongan dari kami.`,
            `Once approved, we send the money within ${payoutDays} working days, in Rupiah, with nothing deducted by us.`,
          ),
          t(
            "Uang kembali lewat cara bayar yang sama kalau bisa. Kalau tidak bisa, misalnya virtual account, kami transfer ke rekening atas nama pembayar.",
            "It goes back the way you paid if possible. If not, for example with a virtual account, we transfer it to a bank account in the payer's name.",
          ),
          t("Setelah uang dikembalikan penuh, paket berbayar Anda berakhir. Data Anda tidak dihapus.", "After a full refund your paid plan ends. Your data isn't deleted."),
        ],
      ],
    },
  ];
}
