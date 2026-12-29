import { Suspense } from "react";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { Content } from "./content";

export const generateMetadata = () => guideMeta("/teks-iklan-kos", "Teks Iklan Kos untuk Mamikos, Facebook, dan WhatsApp", "Buat teks iklan kost siap salin untuk Mamikos, OLX, grup Facebook, status WhatsApp, Threads, X (Twitter), dan Instagram. Isi sekali, jadi lima versi. Gratis, tanpa daftar.");

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        wide
        href="/teks-iklan-kos"
        title={["Teks iklan kos, siap salin", "Kos adverts, ready to copy"]}
        intro={["Isi sekali, langsung jadi lima versi: situs iklan, grup Facebook, status WhatsApp, Threads dan X (Twitter), serta Instagram. Gratis, tanpa daftar.", "Fill it in once and get five versions: listing sites, Facebook groups, WhatsApp status, Threads and X (Twitter), and Instagram. Free, no sign-up. The adverts are in Indonesian."]}
        cta={["Mau kamar kosong dan calon penghuni tercatat rapi?", "Want empty rooms and prospects kept in order?"]}
      >
        {(t) => <Content t={t} />}
      </GuidePage>
    </Suspense>
  );
}
