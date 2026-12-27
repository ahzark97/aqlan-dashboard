"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Caveat } from "next/font/google";
import { ChevronRight, RotateCw } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import { OPEN_DEMO, type Tab } from "./demo-screens";
import { SECTION, SectionHead } from "./section-head";
import css from "./story.module.css";

const pen = Caveat({ subsets: ["latin"], weight: "700", preload: false });
const vars = (v: Record<string, string | number>) => v as CSSProperties;

// Where each note lies on the page (indent, lean), where it flies in from on
// Kozin's side, and where its picture lies beside the notebook.
const NOTES: { pic: string; tab: Tab; indent: string; lean: string; from: [string, string, string]; lies: [string, string, string] }[] = [
  { pic: "wallet", tab: "pay", indent: "0rem", lean: "-1.5deg", from: ["-3rem", "2rem", "-9deg"], lies: ["-20rem", "-8rem", "-14deg"] },
  { pic: "receipt", tab: "bill", indent: "1.2rem", lean: "1deg", from: ["4rem", "3rem", "8deg"], lies: ["19.5rem", "-9.5rem", "12deg"] },
  { pic: "rooms", tab: "rooms", indent: "0.2rem", lean: "-2.5deg", from: ["-4rem", "-1rem", "-6deg"], lies: ["-22.5rem", "1.5rem", "9deg"] },
  { pic: "repairs", tab: "fac", indent: "1rem", lean: "2deg", from: ["3rem", "-3rem", "10deg"], lies: ["21.5rem", "1rem", "-10deg"] },
  { pic: "profit", tab: "report", indent: "0.4rem", lean: "-1deg", from: ["-2rem", "-4rem", "-8deg"], lies: ["-18.5rem", "10rem", "-8deg"] },
];

// Circled in red pen, a little carelessly.
const Circled = ({ children }: { children: ReactNode }) => (
  <span className={`${css.ring} ${css.red}`}>
    {children}
    <svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none" fill="none">
      <path d="M74 4C42 -3 3 3 2 20s36 21 66 17 38-22 24-30S48 1 28 7" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  </span>
);

// One page of an owner's notes; turned over, the same five notes sit in order
// in Kozin, and each opens its screen in the demo below. Tap, drag or use the
// button to turn it.
export function Notebook() {
  const t = useT();
  const [angle, setAngle] = useState(0); // keeps counting, so it never turns back on itself
  const [seen, setSeen] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const tidy = Math.round(angle / 180) % 2 !== 0;

  // Lifts its corner once when it comes into view: this page can be turned.
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.6 });
    look.observe(scene.current!);
    return () => look.disconnect();
  }, []);

  const settle = () => {
    scene.current!.style.removeProperty("--rx");
    scene.current!.style.removeProperty("--ry");
  };
  // While dragging, the notes fall into place the moment Kozin's side shows.
  const turn = (to: number) => {
    book.current!.style.setProperty("--turn", `${to}deg`);
    scene.current!.classList.toggle(css.tidy, Math.round(to / 180) % 2 !== 0);
  };
  const down = (e: PointerEvent) => {
    dragged.current = false;
    if (e.button === 0) drag.current = { x: e.clientX, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) {
      const by = e.clientX - d.x;
      if (!d.moved && Math.abs(by) > 8) {
        d.moved = dragged.current = true;
        settle();
        scene.current!.setPointerCapture(e.pointerId);
        book.current!.dataset.drag = "";
      }
      if (d.moved) turn(angle + by * 0.55);
    } else if (e.pointerType === "mouse") {
      const box = scene.current!.getBoundingClientRect();
      scene.current!.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 14}deg`);
      scene.current!.style.setProperty("--rx", `${(0.5 - (e.clientY - box.top) / box.height) * 10}deg`);
    }
  };
  // Let go past a quarter of the way and it turns; before that it falls back.
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    setTimeout(() => (dragged.current = false)); // once the click that ends a drag has passed
    const by = e.type === "pointercancel" ? 0 : (e.clientX - d.x) * 0.55;
    const to = angle + (Math.abs(by) > 40 ? Math.sign(by) * 180 : 0);
    delete book.current!.dataset.drag;
    turn(to);
    setAngle(to);
  };
  const flip = () => setAngle(angle - 180);

  const words: { note: ReactNode; title: string; line: string; late?: boolean }[] = [
    { note: <>Sari 2-1, <Circled>{t("sudah transfer??", "paid yet??")}</Circled></>, title: "2-1 · Sari & Budi", line: t("Telat 2 hari", "2 days late"), late: true },
    { note: t("internet bayar tgl brp ya", "internet bill, due when?"), title: "Internet", line: t("Jatuh tempo tanggal 8", "Due on the 8th") },
    { note: <>{t("Ayu masuk tgl ", "Ayu moved in on the ")}<s className={css.red}>7</s> 17?</>, title: "2-4 · Ayu", line: t("Ditagih tiap tanggal 17", "Billed every 17th") },
    { note: <>{t("shower bocor, ", "shower leaking, ")}<span className={css.red}>{t("telp tukang!!", "call plumber!!")}</span></>, title: "Shower", line: t("Bocor, menunggu tukang", "Leaking, plumber booked") },
    { note: t("untung bln ini… kira2 aja", "profit this month… roughly?"), title: t("Sisa bulan ini", "Left this month"), line: t("Sewa dikurangi semua biaya", "Rent minus every cost") },
  ];

  return (
    <section id="beda" className={SECTION + " overflow-x-clip"}>
      <SectionHead title={t("Dari catatan acak, jadi rapi.", "From messy notes to one clear list.")}>
        {t("Ini buku catatan seorang pemilik kos. Balik, dan lihat isinya di Kozin.", "This is a kos owner's notebook. Turn the page to see the same notes in Kozin.")}
      </SectionHead>
      <div
        ref={scene}
        className={`${css.scene} ${tidy ? css.tidy : ""} mx-auto max-w-[23.5rem] select-none`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={settle}
        onClickCapture={(e: MouseEvent) => dragged.current && e.stopPropagation()}
        onClick={(e: MouseEvent) => !(e.target as Element).closest("button") && flip()}
      >
        {NOTES.map((n, i) => (
          <span key={n.pic} aria-hidden="true" className={css.thing + " hidden lg:block"} style={vars({ "--x": n.lies[0], "--y": n.lies[1], "--r": n.lies[2], "--i": i })}>
            <Pic name={n.pic} className="moves" />
          </span>
        ))}
        <div className={css.tilt}>
          <div className={css.hint + (seen && angle === 0 ? " " + css.peek : "")}>
            <div ref={book} className={css.book} style={vars({ "--turn": `${angle}deg` })}>
              {[-6, -3, 0, 3, 6].map((z) => (
                <span key={z} aria-hidden="true" className={css.sheet} style={vars({ "--z": `${z}px` })} />
              ))}

              <div aria-hidden={tidy} className={`${css.face} ${css.front} ${css.paper} night-dim ${pen.className} min-h-[27rem] pb-24 pl-[3.6rem] pr-2.5 sm:pl-[3.9rem] sm:pr-4 pt-4 text-[1.6rem] leading-[2.2rem]`}>
                <span aria-hidden="true" className={css.coffee} />
                <p className="text-right text-xl opacity-70">{t("5 Januari", "5 January")}</p>
                <ul className="mt-3 space-y-[1.1rem]">
                  {words.map((w, i) => (
                    <li key={i} className="relative origin-left" style={{ marginLeft: NOTES[i].indent, rotate: NOTES[i].lean }}>
                      {w.note}
                    </li>
                  ))}
                </ul>
              </div>
              <span aria-hidden="true" className={css.rings}>
                {Array.from({ length: 11 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span aria-hidden="true" className={`${css.sticky} ${pen.className} text-2xl leading-none`}>
                {t("cek WA lagi!", "check WA again!")}
              </span>

              <div inert={!tidy} className={`${css.face} ${css.back} flex flex-col rounded-[1.5rem] bg-chrome p-2 shadow-2xl ring-1 ring-snow/10`}>
                <p className="flex items-center gap-2.5 px-3 pb-3 pt-2 text-sm font-semibold text-cream">
                  <LogoMark className="h-7 w-7" />
                  Kos Melati
                  <span className="ml-auto text-xs font-normal opacity-75">{t("5 Januari", "5 January")}</span>
                </p>
                <ul className="flex flex-1 flex-col gap-2 rounded-[1.1rem] bg-stone-50 p-2.5">
                  {words.map((w, i) => (
                    <li key={i} className={css.row + " flex flex-1"} style={vars({ "--x": NOTES[i].from[0], "--y": NOTES[i].from[1], "--r": NOTES[i].from[2], "--i": i })}>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent<Tab>(OPEN_DEMO, { detail: NOTES[i].tab }))}
                        className="key key-plain key-small flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left"
                      >
                        <Pic name={NOTES[i].pic} className="h-10 w-10 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-tight text-stone-900">{w.title}</span>
                          <span className={"mt-0.5 block text-sm leading-tight " + (w.late ? "font-semibold text-red-700" : "text-stone-600")}>{w.line}</span>
                        </span>
                        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-500" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-10 text-center">
        <button type="button" onClick={flip} className="key key-gold inline-flex min-h-12 items-center gap-2 rounded-xl px-6 font-semibold">
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          {tidy ? t("Lihat bukunya lagi", "Back to the notebook") : t("Balik halamannya", "Turn the page")}
        </button>
        <p className="mt-4 text-sm opacity-75">
          {tidy ? t("Ketuk satu catatan untuk membukanya di demo.", "Tap a note to open it in the demo.") : t("Atau geser halamannya.", "Or drag the page.")}
        </p>
      </div>
    </section>
  );
}
