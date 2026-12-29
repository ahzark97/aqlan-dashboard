import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { Content } from "./content";

export const generateMetadata = () => guideMeta("/contoh-kontrak-kos", "Contoh Kontrak Kos dan Tata Tertib", "Contoh surat perjanjian sewa kamar kost dan rumah kontrakan, lengkap dengan tata tertib. Tinggal salin dan isi. Gratis.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        href="/contoh-kontrak-kos"
        title={["Contoh kontrak kos dan tata tertib", "Sample kos contract and house rules"]}
        intro={["Contoh perjanjian sewa untuk kamar kost dan rumah kontrakan. Salin, isi bagian yang kosong, lalu sesuaikan dengan aturan Anda.", "Sample rental agreements for a kos room and a whole house, in Indonesian. Copy one, fill in the blanks and change it to fit your rules."]}
        cta={["Mau kontraknya terisi sendiri dan ditandatangani dari HP? Ada di paket Pro.", "Want it filled in for you and signed on a phone? That's in the Pro plan."]}
      >
        {(t) => <Content t={t} />}
      </GuidePage>
    </Suspense>
  );
}
