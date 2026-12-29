import Link from "next/link";
import { Calculator, ChevronRight, FileSignature, Megaphone, MessageSquareText, Presentation, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getT, titled } from "@/lib/i18n";

export const generateMetadata = () => titled("Alat & panduan", "Tools & guides");

// The free tools of the public site, inside the app and filled in where Kozin
// knows the answer. Open to staff too: no tenant or money data here.
export default async function ToolsPage() {
  const { t } = await getT();
  const list = [
    { href: "/poster", Icon: Presentation, tone: "bg-cat-pay text-cat-pay-ink", name: t("Poster dan tanda", "Posters and signs"), note: t("Tata tertib, aturan dapur, kamar disewakan. Cetak A4.", "House rules, kitchen rules, room for rent. Print on A4.") },
    { href: "/alat/iklan", Icon: Megaphone, tone: "bg-cat-net text-cat-net-ink", name: t("Teks iklan kos", "Kos adverts"), note: t("Untuk Mamikos, Facebook, WhatsApp, Threads, X, dan Instagram.", "For Mamikos, Facebook, WhatsApp, Threads, X and Instagram.") },
    { href: "/alat/kwitansi", Icon: ReceiptText, tone: "bg-cat-water text-cat-water-ink", name: t("Kwitansi manual", "Manual receipt"), note: t("Untuk uang di luar tagihan Kozin.", "For money outside Kozin's bills.") },
    { href: "/alat/kalkulator", Icon: Calculator, tone: "bg-cat-online text-cat-online-ink", name: t("Kalkulator untung", "Profit calculator"), note: t("Coba-coba angka: kalau sewa naik, kalau ada kamar kosong.", "Try out numbers: a higher rent, an empty room.") },
    { href: "/alat/menagih", Icon: MessageSquareText, tone: "bg-cat-power text-cat-power-ink", name: t("Cara menagih sewa", "How to collect rent"), note: t("Kapan mengingatkan, dan contoh pesannya.", "When to remind people, and what to write.") },
    { href: "/alat/kontrak", Icon: FileSignature, tone: "bg-cat-net text-cat-net-ink", name: t("Contoh kontrak dan tata tertib", "Sample contract and rules"), note: t("Salin dan isi sendiri.", "Copy one and fill it in.") },
  ];
  return (
    <div className="space-y-5">
      <PageHeader pic="gear" title={t("Alat & panduan", "Tools & guides")} subtitle={t("Alat kecil untuk mengurus kos.", "Small tools for running your kos.")} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map(({ href, Icon, tone, name, note }) => (
          <li key={href}>
            <Link href={href} className="slab slab-lift flex h-full items-center gap-4 rounded-2xl bg-white p-4 sm:p-5">
              <span aria-hidden="true" className={"grid h-12 w-12 shrink-0 place-items-center rounded-xl " + tone}><Icon className="h-6 w-6" /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold text-stone-900">{name}</span><span className="block text-sm text-stone-600">{note}</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
