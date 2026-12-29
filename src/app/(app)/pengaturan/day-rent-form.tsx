"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ProTag } from "@/components/plan-tag";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";

// Inside the rent card: rooms by the day for people who aren't tenants. Off
// until switched on, and switching on says what to check first. Saved with the
// page's own save bar. children: the two prices, kept while it is off.
export function DayRentSwitch({ on: start, pro, onTouch, children }: { on: boolean; pro: boolean; onTouch: () => void; children: ReactNode }) {
  const t = useT();
  const [on, setOn] = useState(start);
  const [ask, popup] = useAsk();
  // "Batalkan" resets the form's fields; the switch goes back with them.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = box.current?.closest("form"), back = () => setOn(start);
    form?.addEventListener("reset", back);
    return () => form?.removeEventListener("reset", back);
  }, [start]);
  const set = (next: boolean) => { setOn(next); onTouch(); };
  const flip = () => {
    if (on || start) return set(!on);
    ask({
      title: t("Terima tamu harian dari umum?", "Take day guests from the public?"),
      body: t("Menerima tamu harian bisa dianggap usaha penginapan, dengan izin dan pajak daerah yang berbeda dari kos bulanan. Aturannya beda di tiap daerah, jadi tanyakan dulu ke pemerintah daerah Anda. Kozin hanya membantu mencatat.", "Taking guests by the day can count as a lodging business, with other permits and local tax than a monthly kos. The rules differ by area, so ask your local government first. Kozin only helps you keep the records."),
      yes: t("Sudah saya cek, nyalakan", "I've checked, switch on"), danger: false, run: () => set(true),
    });
  };
  const name = t("Sewa harian untuk umum", "By the day for the public");
  if (!pro) {
    return (
      <div id="s-day-rent" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-sm">
        <span className="font-semibold text-stone-900">{name} <ProTag /></span>
        <Link href="/langganan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 font-semibold">{t("Lihat paket", "See plans")}</Link>
      </div>
    );
  }
  return (
    <div ref={box} id="s-day-rent" className="scroll-mt-24 border-t border-stone-200 pt-1">
      <input type="hidden" name="day_rent" value={on ? "on" : "off"} />
      <button type="button" role="switch" aria-checked={on} onClick={flip} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left text-sm font-semibold text-stone-900">
        {name}
        <span className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors " + (on ? "bg-emerald-600" : "bg-stone-300")}>
          <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] " + (on ? "left-[1.375rem]" : "left-0.5")} />
        </span>
      </button>
      <div hidden={!on}>
        {children}
        <p className="mt-2 text-xs text-stone-600">{t("Hanya kamar kosong, dibayar di depan. Catat tamunya dari halaman kamar.", "Empty rooms only, paid up front. Record guests on the room's page.")}</p>
      </div>
      {popup}
    </div>
  );
}
