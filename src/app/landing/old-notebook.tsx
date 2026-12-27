"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { Caveat } from "next/font/google";
import { Move } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import css from "./old-notebook.module.css";

const pen = Caveat({ subsets: ["latin"], weight: "700", preload: false });

// The owner's old notebook with a pane of glass on it. Under the glass the same
// note is already in Kozin. The glass follows the mouse, a finger that drags
// sideways, or a tap on a note, and comes to rest on the nearest note. Two
// layers of the same size: the paper, and the tidy one cut to the glass.
// The names and amounts are the ones in the sample app below.
export function OldNotebook() {
  const t = useT();
  const book = useRef<HTMLDivElement>(null);
  const used = useRef(false);
  const red = (words: string) => <span className={css.red}>{words}</span>;
  const notes: { note: ReactNode; pic: string; title: string; line: string; late?: boolean }[] = [
    { note: <>{t("Sari 2-1, ", "Sari 2-1, ")}{red(t("sudah transfer??", "paid yet??"))}</>, pic: "bills", title: t("Sari, kamar 2-1", "Sari, room 2-1"), line: t("Rp2.200.000, telat 2 hari", "Rp2.200.000, 2 days late"), late: true },
    { note: <>{t("Ayu masuk tgl ", "Ayu moved in on the ")}<s className={css.red}>7</s> 17?</>, pic: "calendar", title: t("Ayu, kamar 2-4", "Ayu, room 2-4"), line: t("Ditagih tiap tanggal 17", "Billed every 17th") },
    { note: t("untung bln ini… kira2 aja", "profit this month… roughly?"), pic: "profit", title: t("Untung Desember", "December profit"), line: t("Rp8.750.000, terhitung sendiri", "Rp8.750.000, added up for you") },
    { note: <>{t("shower bocor, ", "shower leaking, ")}{red(t("telp tukang!!", "call plumber!!"))}</>, pic: "repairs", title: t("Shower kamar 2-3", "Shower, room 2-3"), line: t("Perbaikan, menunggu tukang", "Being fixed, plumber booked") },
    { note: t("telat 8 hr, denda brp ya", "8 days late, what's the fee"), pic: "discount", title: t("Denda Rp50.000", "Late fee Rp50.000"), line: t("Ikut aturan Anda", "By your own rule") },
    { note: t("wifi bayar tgl brp??", "wifi bill, due when??"), pic: "receipt", title: t("Wifi Rp400.000", "Wifi Rp400.000"), line: t("Diingatkan sebelum jatuh tempo", "You're reminded before it's due") },
  ];

  const cells = () => [...book.current!.querySelectorAll<HTMLElement>("[data-note]")];
  const put = (x: number, y: number) => {
    const b = book.current!, w = b.clientWidth, h = b.clientHeight, gw = +b.dataset.w!, gh = +b.dataset.h!;
    b.style.setProperty("--gx", `${Math.min(w - gw - 6, Math.max(6, x))}px`);
    b.style.setProperty("--gy", `${Math.min(h - gh - 6, Math.max(6, y))}px`);
  };
  const rest = (i: number) => {
    const c = cells()[i], b = book.current!;
    b.removeAttribute("data-held");
    put(c.offsetLeft + c.offsetWidth / 2 - +b.dataset.w! / 2, c.offsetTop + c.offsetHeight / 2 - +b.dataset.h! / 2);
    b.dataset.at = String(i);
  };

  useEffect(() => {
    const b = book.current!;
    // the glass is as big as one note
    const fit = () => {
      const c = cells()[0];
      if (!c?.offsetWidth) return;
      b.dataset.w = String(c.offsetWidth + 10);
      b.dataset.h = String(c.offsetHeight + 10);
      b.style.setProperty("--gw", `${b.dataset.w}px`);
      b.style.setProperty("--gh", `${b.dataset.h}px`);
      rest(+(b.dataset.at ?? 0));
      b.dataset.ready = "";
    };
    const sized = new ResizeObserver(fit);
    sized.observe(b);
    // once, when it is first seen: the glass moves over by itself, so it's clear that it can
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-still");
      if (!calm) setTimeout(() => used.current || rest(1), 900);
    }, { threshold: 0.7 });
    seen.observe(b);
    return () => { sized.disconnect(); seen.disconnect(); };
  }, []);

  const follow = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !e.buttons) return;
    used.current = true;
    const b = book.current!, r = b.getBoundingClientRect();
    b.dataset.held = "";
    put(e.clientX - r.left - +b.dataset.w! / 2, e.clientY - r.top - +b.dataset.h! / 2);
  };
  const settle = () => {
    const b = book.current!;
    if (!("held" in b.dataset)) return;
    const x = parseFloat(b.style.getPropertyValue("--gx")) + +b.dataset.w! / 2, y = parseFloat(b.style.getPropertyValue("--gy")) + +b.dataset.h! / 2;
    const far = cells().map((c) => Math.hypot(c.offsetLeft + c.offsetWidth / 2 - x, c.offsetTop + c.offsetHeight / 2 - y));
    rest(far.indexOf(Math.min(...far)));
  };

  const grid = "grid auto-rows-fr grid-cols-2 gap-x-2 gap-y-2 p-4 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-3 sm:p-7 ";
  const cell = "flex min-h-24 max-[359px]:min-h-28 items-center sm:min-h-28 ";
  return (
    <div ref={book} className={css.book} onPointerMove={follow} onPointerLeave={settle} onPointerUp={(e) => e.pointerType !== "mouse" && settle()} onPointerCancel={settle}>
      <div className={css.paper + " night-dim"}><span className={css.coffee} /></div>
      <ul className={grid + "relative"}>
        {notes.map((n, i) => (
          <li key={i} data-note="" className={cell}>
            <button type="button" onClick={() => { used.current = true; rest(i); }} onFocus={(e) => e.currentTarget.matches(":focus-visible") && rest(i)}
              className={`${pen.className} ${css.note} h-full w-full cursor-pointer rounded-xl px-2 text-left text-[1.45rem] leading-[1.15] sm:px-4 sm:text-[1.9rem]`} style={{ rotate: ["-1.6deg", "1.2deg", "-0.8deg", "1.4deg", "-1.2deg", "0.8deg"][i] }}>
              {n.note}
              <span className="sr-only">{t(". Di Kozin: ", ". In Kozin: ") + n.title + ", " + n.line}</span>
            </button>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className={css.tidy + " bg-white"}>
        <ul className={grid + "h-full"}>
          {notes.map((n, i) => (
            <li key={i} className={cell + "gap-2.5 px-1 sm:gap-3.5 sm:px-3 max-sm:flex-col max-sm:items-start max-sm:justify-center max-sm:gap-1"}>
              <Pic name={n.pic} className="h-8 w-8 shrink-0 sm:h-12 sm:w-12" />
              <span className="min-w-0">
                <span className="block font-display text-[0.95rem] font-bold leading-tight text-stone-900 sm:text-lg">{n.title}</span>
                <span className={"mt-0.5 block text-xs leading-snug sm:text-sm " + (n.late ? "font-semibold text-red-700" : "text-stone-600")}>{n.line}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <span aria-hidden="true" className={css.pane}><Move className="h-4 w-4" /></span>
    </div>
  );
}
