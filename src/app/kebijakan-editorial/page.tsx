import { Suspense } from "react";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { getT, titled } from "@/lib/i18n";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

export const generateMetadata = async () => ({
  ...(await titled("Kebijakan editorial", "Editorial policy")),
  robots: { index: SITE.legal.final, follow: true },
  alternates: { canonical: `${SITE_URL}/kebijakan-editorial` },
});

export default function EditorialPage() {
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
      title={t("Kebijakan editorial", "Editorial policy")}
      intro={t(
        "Cara kami menulis dan memperbaiki isi kozin.id: halaman ini, contoh aplikasi, FAQ, pitch deck, dan artikel kalau nanti ada.",
        "How we write and correct what's on kozin.id: these pages, the sample app, the FAQ, the pitch deck, and any articles we add later.",
      )}
      sections={sections(t)}
    />
  );
}

function sections(t: T): LegalSection[] {
  return [
    {
      title: t("Apa yang kami tulis tentang Kozin", "What we say about Kozin"),
      body: [
        [
          t("Fitur ditulis sesuai yang sudah bisa dipakai di aplikasi. Yang masih direncanakan selalu diberi tanda \"Segera\".", "We describe features as they work in the app. Anything still planned is always marked \"Soon\"."),
          t("Nama, kamar, dan angka di contoh aplikasi dan gambar adalah karangan, bukan data penghuni sungguhan.", "The names, rooms and amounts in the sample app and pictures are made up. They are not real tenants' data."),
          t("Harga di halaman utama adalah harga yang berlaku. Kalau berubah, halamannya kami perbarui.", "The prices on the home page are the current ones. If they change, we update the page."),
        ],
      ],
    },
    {
      title: t("Testimoni dan perbandingan", "Testimonials and comparisons"),
      body: [
        [
          t("Testimoni hanya dari orang yang benar-benar memakai Kozin, dan dengan izin mereka.", "Testimonials only come from people who really use Kozin, with their permission."),
          t("Kalau kami membandingkan dengan aplikasi lain, kami memakai informasi publik mereka dan menulis tanggalnya.", "If we compare Kozin with another app, we use its public information and give the date."),
          t("Tulisan yang dibayar atau bekerja sama dengan pihak lain diberi tanda yang jelas.", "Anything paid for or made with a partner is clearly marked."),
        ],
      ],
    },
    {
      title: t("Sumber dan bantuan AI", "Sources and AI"),
      body: [
        t("Untuk hal seperti hukum, pajak, atau angka pasar, kami menyebut sumbernya. Isinya informasi umum, bukan nasihat hukum, pajak, atau keuangan.", "For things like law, tax or market figures, we name the source. It is general information, not legal, tax or financial advice."),
        t("Sebagian tulisan dan gambar dibuat dengan bantuan AI. Kozin tetap bertanggung jawab atas isinya.", "Some text and pictures are made with the help of AI. Kozin remains responsible for them."),
      ],
    },
    {
      title: t("Menemukan yang salah?", "Found a mistake?"),
      body: [
        t(`Kirim email ke ${SITE.email}, sebutkan halamannya dan apa yang keliru. Kalau memang salah, kami perbaiki.`, `Email ${SITE.email} with the page and what's wrong. If it's a mistake, we'll correct it.`),
      ],
    },
  ];
}
