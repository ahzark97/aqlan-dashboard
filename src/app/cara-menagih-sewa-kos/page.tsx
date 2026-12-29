import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { JsonLd } from "@/components/json-ld";
import { SITE_URL } from "@/lib/site-url";
import { Content } from "./content";

export const generateMetadata = () => guideMeta("/cara-menagih-sewa-kos", "Cara Menagih Sewa Kos, dengan Contoh Pesan", "Cara menagih sewa kost tanpa bikin suasana tidak enak: kapan mengingatkan, contoh pesan WhatsApp, aturan denda, dan langkah kalau tetap telat.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        href="/cara-menagih-sewa-kos"
        title={["Cara menagih sewa kos tanpa bikin tidak enak", "How to collect rent and stay on good terms"]}
        intro={["Menagih jadi berat kalau aturannya baru dibicarakan saat sudah telat. Berikut cara yang rapi untuk kost, lengkap dengan contoh pesan yang bisa disalin.", "Asking for rent is hard when the rules only come up once someone is late. Here's a tidy way to do it, with messages you can copy."]}
        cta={["Mau tagihannya disiapkan otomatis, Anda tinggal kirim?", "Want the bills prepared for you, so you just press send?"]}
      >
        {(t) => (
          <>
            <JsonLd data={{ "@type": "Article", headline: "Cara menagih sewa kos tanpa bikin tidak enak", inLanguage: "id", mainEntityOfPage: `${SITE_URL}/cara-menagih-sewa-kos`, author: { "@type": "Organization", name: "Kozin", url: `${SITE_URL}/` } }} />
            <Content t={t} />
          </>
        )}
      </GuidePage>
    </Suspense>
  );
}
