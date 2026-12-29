import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { Content } from "./content";

export const generateMetadata = () => guideMeta("/kalkulator-kos", "Kalkulator Untung Kos", "Hitung untung bersih kost Anda per bulan: sewa masuk, biaya, kamar kosong, dan berapa tahun balik modal. Gratis, tanpa daftar.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        href="/kalkulator-kos"
        title={["Kalkulator untung kos", "Kos profit calculator"]}
        intro={["Isi angka kost Anda, untung bersihnya langsung kelihatan. Gratis, tanpa daftar, dan angkanya tidak dikirim ke mana-mana.", "Fill in the numbers of your kos and see the net profit at once. Free, no sign-up, and your numbers aren't sent anywhere."]}
        cta={["Mau angka ini terhitung sendiri tiap bulan?", "Want this worked out for you every month?"]}
      >
        {(t) => <Content t={t} />}
      </GuidePage>
    </Suspense>
  );
}
