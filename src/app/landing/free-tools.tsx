import Link from "next/link";
import { Calculator, Megaphone, Presentation, ReceiptText } from "lucide-react";
import type { T } from "@/lib/i18n-shared";

// For who isn't ready to sign up: the free tools, one row. The guides are in
// the footer with them (src/lib/guides.ts).
export function FreeTools({ t }: { t: T }) {
  const tools = [
    { href: "/poster-kos", Icon: Presentation, tone: "bg-cat-pay text-cat-pay-ink", name: t("Poster & tanda", "Posters & signs") },
    { href: "/kwitansi-kos", Icon: ReceiptText, tone: "bg-cat-water text-cat-water-ink", name: t("Kwitansi", "Receipt") },
    { href: "/teks-iklan-kos", Icon: Megaphone, tone: "bg-cat-net text-cat-net-ink", name: t("Teks iklan", "Advert text") },
    { href: "/kalkulator-kos", Icon: Calculator, tone: "bg-cat-online text-cat-online-ink", name: t("Kalkulator", "Calculator") },
  ];
  return (
    <section aria-labelledby="alat-gratis" className="px-4 py-2 sm:px-6 sm:py-6">
      <div className="glass mx-auto max-w-6xl rounded-2xl p-4 lg:flex lg:items-center lg:justify-center lg:gap-6">
        <h2 id="alat-gratis" className="text-balance text-center font-display text-lg font-bold lg:max-w-56 lg:text-left">{t("Belum mau daftar? Pakai alat gratisnya dulu.", "Not ready to sign up? Use the free tools first.")}</h2>
        <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4 lg:mt-0 lg:flex lg:gap-3">
          {tools.map(({ href, Icon, tone, name }) => (
            <li key={href}>
              <Link href={href} className="key key-plain key-small flex h-full min-h-12 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-sm font-semibold leading-tight md:px-3.5">
                <span aria-hidden="true" className={"grid h-8 w-8 shrink-0 place-items-center rounded-lg " + tone}><Icon className="h-4 w-4" /></span>
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
