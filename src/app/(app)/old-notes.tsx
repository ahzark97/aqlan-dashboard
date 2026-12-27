"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Caveat } from "next/font/google";
import { ChevronRight, RotateCw } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import css from "./old-notes.module.css";

const pen = Caveat({ subsets: ["latin"], weight: "700", preload: false });

// For a kos nobody lives in yet: the notes an owner used to keep, and the page
// in Kozin each one belongs on. Goes away once the first tenant is in. The
// names on the paper are made up.
export function OldNotes() {
  const t = useT();
  const [tidy, setTidy] = useState(false);
  const red = (words: string) => <span className={css.red}>{words}</span>;
  const notes: { note: ReactNode; pic: string; href: string; title: string; line: string }[] = [
    { note: <>{t("Ayu masuk tgl ", "Ayu moved in on the ")}<s className={css.red}>7</s> 17?</>, pic: "rooms", href: "/kamar", title: t("Penghuni, tanggal masuk", "Tenants, move-in dates"), line: t("Kamar: ketuk kamarnya", "Rooms: tap the room") },
    { note: <>Sari 2-1, {red(t("sudah transfer??", "paid yet??"))}</>, pic: "wallet", href: "/pembayaran", title: t("Siapa yang sudah bayar", "Who has paid"), line: t("Pembayaran: tagihan otomatis", "Payments: automatic bills") },
    { note: t("internet bayar tgl brp ya", "internet bill, due when?"), pic: "receipt", href: "/bill", title: t("Listrik, internet, gaji", "Power, internet, wages"), line: t("Biaya operasional", "Operating costs") },
    { note: <>{t("shower bocor, ", "shower leaking, ")}{red(t("telp tukang!!", "call plumber!!"))}</>, pic: "repairs", href: "/fasilitas", title: t("Barang rusak, servis AC", "Repairs, AC service"), line: t("Fasilitas", "Facilities") },
    { note: t("untung bln ini… kira2 aja", "profit this month… roughly?"), pic: "profit", href: "/laporan", title: t("Untung bersih", "Net profit"), line: t("Laporan: terhitung sendiri", "Reports: adds itself up") },
  ];
  return (
    <section aria-labelledby="old-notes" className="slab grid items-center gap-6 rounded-2xl bg-white p-5 sm:p-6 md:grid-cols-[1fr_22rem] md:gap-10 lg:p-8">
      <div>
        <h2 id="old-notes" className="text-xl sm:text-2xl">{t("Pindah dari buku catatan?", "Moving from a notebook?")}</h2>
        <p className="mt-2 max-w-md text-stone-600">{t("Balik halamannya untuk melihat tiap catatan lama Anda ada di mana di Kozin. Mulai dari penghuni, sisanya menyusul.", "Turn the page to see where each of your old notes goes in Kozin. Start with your tenants, the rest follows.")}</p>
        <button type="button" onClick={() => setTidy(!tidy)} aria-expanded={tidy} className="key key-teal mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold">
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          {tidy ? t("Lihat bukunya lagi", "Back to the notebook") : t("Balik halamannya", "Turn the page")}
        </button>
      </div>
      <div className={css.scene + " mx-auto w-full max-w-[22rem]"}>
        <div className={css.book} data-tidy={tidy || undefined}>
          <div aria-hidden="true" className={`${css.face} ${css.front} ${css.paper} ${pen.className} min-h-[23rem] pl-[3.6rem] pr-2 pt-6 text-[1.5rem] leading-[2.2rem]`}>
            <span className={css.coffee} />
            <ul className="space-y-[1.1rem]">
              {notes.map((n, i) => <li key={i} style={{ rotate: ["-1.5deg", "1deg", "-2deg", "1.5deg", "-1deg"][i] }}>{n.note}</li>)}
            </ul>
          </div>
          <span aria-hidden="true" className={css.rings}>{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span>
          <ul inert={!tidy} className={`${css.face} ${css.back} flex flex-col gap-2 rounded-2xl bg-stone-100 p-2.5`}>
            {notes.map((n, i) => (
              <li key={n.href} className={css.row + " flex flex-1"} style={{ "--i": i } as CSSProperties}>
                <Link href={n.href} className="key key-plain key-small flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left">
                  <Pic name={n.pic} className="h-9 w-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-tight text-stone-900">{n.title}</span>
                    <span className="mt-0.5 block text-xs leading-tight text-stone-600">{n.line}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-500" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
