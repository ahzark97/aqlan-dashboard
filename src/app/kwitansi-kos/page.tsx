import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { Content } from "./content";

export const generateMetadata = () => guideMeta("/kwitansi-kos", "Kwitansi Kos: Buat dan Cetak Gratis", "Buat kwitansi pembayaran kost lengkap dengan terbilang, lalu cetak, simpan PDF, atau kirim ke WhatsApp. Gratis, tanpa daftar.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        href="/kwitansi-kos"
        title={["Kwitansi kos, langsung jadi", "A kos receipt, ready at once"]}
        intro={["Isi nama dan jumlahnya, terbilangnya ditulis sendiri. Cetak, simpan sebagai PDF, atau kirim ke WhatsApp. Gratis, tanpa daftar.", "Fill in the name and amount; the amount in words is written for you. Print it, save a PDF or send it on WhatsApp. Free, no sign-up. The receipt itself is in Indonesian."]}
        cta={["Mau kwitansinya jadi sendiri tiap penghuni bayar?", "Want a receipt by itself each time a tenant pays?"]}
      >
        {(t) => <Content t={t} />}
      </GuidePage>
    </Suspense>
  );
}
