import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { JsonLd } from "@/components/json-ld";
import { DEFAULT_RULES } from "@/lib/contract";
import { TEMPLATES } from "@/lib/poster";
import { signupOpen } from "@/lib/signup";
import { SITE_URL } from "@/lib/site-url";
import { GuestPoster } from "./guest";

export const generateMetadata = () => guideMeta("/poster-kos", "Poster dan Tanda Kos Siap Cetak: Tata Tertib, Kamar Disewakan", "Buat poster kost siap cetak: tata tertib, kamar disewakan, aturan kulkas dan toilet, lepas sepatu, dilarang merokok, area CCTV. Ubah tulisan dan warna, cetak A4. Gratis, tanpa daftar.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        wide
        href="/poster-kos"
        title={["Poster dan tanda kos, siap cetak", "Kos posters and signs, ready to print"]}
        intro={["Pilih posternya, ubah tulisan dan warnanya, lalu cetak di kertas A4 atau simpan sebagai gambar. Gratis dan tanpa daftar.", "Pick a poster, change the words and colours, then print it on A4 or save it as a picture. Free, no sign-up. The posters are in Indonesian, for your tenants."]}
        cta={["Mau nama, logo, dan tata tertib kos Anda terisi sendiri?", "Want your kos's name, logo and rules filled in for you?"]}
        perk={["Poster dari akun Kozin memakai logo Anda dan tanpa tulisan kozin.id.", "Posters from a Kozin account carry your logo, without the kozin.id line."]}
      >
        {(t) => (
          <>
            <JsonLd data={{ "@type": "WebApplication", name: "Poster kos Kozin", url: `${SITE_URL}/poster-kos`, applicationCategory: "DesignApplication", operatingSystem: "Web", inLanguage: "id", offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" } }} />
            <GuestPoster rules={DEFAULT_RULES} join={signupOpen() ? "/daftar" : "/#kontak"} />
            <section>
              <h2>{t("Poster yang bisa dibuat", "Posters you can make")}</h2>
              <ul className="grid list-disc gap-x-8 gap-y-1 pl-5 sm:grid-cols-2">{TEMPLATES.map((x) => <li key={x.id}>{t(x.name[0], x.name[1])}</li>)}</ul>
            </section>
            <section>
              <h2>{t("Supaya posternya dibaca penghuni", "So tenants actually read it")}</h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("Satu poster untuk satu tempat. Aturan kulkas di pintu kulkas, bukan di dinding depan.", "One poster for one place. Fridge rules go on the fridge, not in the hallway.")}</li>
                <li>{t("Paling banyak enam aturan. Lebih dari itu biasanya tidak dibaca.", "Six rules at most. Longer lists usually go unread.")}</li>
                <li>{t("Tulis yang boleh, bukan hanya larangan.", "Say what is allowed, not only what isn't.")}</li>
                <li>{t("Laminating poster di dapur dan kamar mandi supaya tahan air.", "Laminate the ones in the kitchen and bathroom.")}</li>
                <li>{t("Tempel kode WiFi di dalam kos saja, jangan di depan.", "Put the WiFi code up inside only, never out front.")}</li>
              </ul>
            </section>
          </>
        )}
      </GuidePage>
    </Suspense>
  );
}
