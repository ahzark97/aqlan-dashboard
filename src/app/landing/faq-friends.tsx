"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { useT } from "@/components/lang-provider";
import css from "./faq-friends.module.css";

// Company beside the questions on a computer, where the page is empty: a kos
// house asks about running a kos, the cat answers with what Kozin does. The chat goes on by itself
// while it is on screen; a tap on the house asks the next one, a tap on the
// cat pets it. Just for fun: nothing here is needed to use the page, so
// phones, which have no room beside the list, do without. They belong inside
// a "relative" box around the list and keep their place there.
const NEXT = 9000; // ms a chat stays before the next one
const TYPING = 1900; // ms the cat needs to answer
const PURR = 1700;

export function FaqFriends() {
  const t = useT();
  const house = useRef<HTMLButtonElement>(null);
  const [n, setN] = useState(0);
  const [typing, setTyping] = useState(false);
  const [pets, setPets] = useState(0);
  const [happy, setHappy] = useState(false);
  // The house asks what a kos owner asks; the cat answers with what Kozin does
  // today. Keep these true when features change, and short: three lines at most.
  const chats: [string, string][] = [
    [t("Siapa yang telat bayar?", "Who's late on rent?"), t("Cek Dashboard. Aku cek mangkuk.", "Check the Dashboard. I'll check my bowl.")],
    [t("Capek ngetik tagihan…", "Tired of typing bills…"), t("Sekali ketuk, draf WA siap.", "One tap, WhatsApp draft ready.")],
    [t("Kamar mana yang kosong?", "Which rooms are empty?"), t("Lihat peta kamar. Satu buatku?", "See the room map. One for me?")],
    [t("Tanggal masuknya beda-beda!", "They all moved in on different days!"), t("Tenang, tagihannya ikut.", "Relax, the bills follow.")],
    [t("Foto KTP aman, kan?", "Are the ID photos safe?"), t("Aman. Cuma pemilik yang bisa buka.", "Yes. Only the owner can open them.")],
    [t("Bulan ini untung, nggak?", "Did we profit this month?"), t("Buka Laporan. Sisihkan buat ikan.", "Open Reports. Save some for fish.")],
    [t("Depositnya kecampur sewa?", "Is the deposit mixed with rent?"), t("Nggak. Dicatat terpisah.", "No. It's kept separate.")],
    [t("Keran kamar 2-1 bocor!", "Room 2-1's tap is leaking!"), t("Catat di Fasilitas. Aku benci air.", "Log it in Facilities. I hate water.")],
  ];
  const [question, answer] = chats[n % chats.length];
  const ask = () => {
    setN((i) => i + 1);
    setTyping(true);
    setHappy(false);
  };

  useEffect(() => {
    if (typing) {
      const done = setTimeout(() => setTyping(false), TYPING);
      return () => clearTimeout(done);
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const again = setInterval(() => {
      const el = house.current;
      const resting = !el?.offsetParent || document.hidden || calm.matches || el.closest("[data-still], [data-off]");
      const box = el?.getBoundingClientRect();
      if (!resting && box && box.bottom > 0 && box.top < innerHeight) ask();
    }, NEXT);
    return () => clearInterval(again);
  }, [typing, n]);

  useEffect(() => {
    if (!happy) return;
    const done = setTimeout(() => setHappy(false), PURR);
    return () => clearTimeout(done);
  }, [happy, pets]);

  const friend = css.friend + " group/f absolute hidden w-40 cursor-pointer select-none flex-col items-center rounded-3xl outline-offset-8 min-[1180px]:flex xl:w-44";
  // Fixed height, filled from below: a longer line never moves the drawing.
  const speech = "moves flex h-[5.25rem] w-full items-end pb-2.5 " + css.float;
  const bubble = css.pop + " max-w-full rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold leading-snug shadow-md";
  const hint = "mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-air-ink/8 px-3 text-xs font-semibold text-air-ink ring-1 ring-air-ink/15 transition-colors group-hover/f:bg-gold-500 group-hover/f:text-on-gold group-hover/f:ring-gold-500";
  return (
    <>
      <button ref={house} type="button" onClick={ask} data-talking={typing || undefined} className={friend + " right-full top-0 mr-5 xl:mr-6"}>
        <span className={speech + " justify-end"}>
          <span key={n} className={bubble + " origin-bottom rounded-br-sm bg-white text-stone-800 ring-1 ring-stone-200"}>{question}</span>
        </span>
        <House />
        <span className={hint}>
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Ketuk rumahnya", "Tap the house")}
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          setPets((i) => i + 1);
          setHappy(true);
        }}
        data-typing={(typing && !happy) || undefined}
        data-happy={happy || undefined}
        className={friend + " left-full top-14 ml-5 xl:ml-6"}
      >
        <span className={speech + " justify-start"} style={{ animationDelay: "-2.5s" }}>
          <span key={`${n} ${typing} ${happy}`} className={bubble + " origin-bottom-left rounded-bl-sm bg-wa-bubble text-wa-ink"}>
            {happy ? (
              "Prrr…"
            ) : typing ? (
              <span className="flex h-5 items-center gap-1" aria-label={t("Kucing sedang mengetik", "The cat is typing")}>
                {[0, 1, 2].map((i) => <span key={i} className={css.dot + " h-1.5 w-1.5 rounded-full bg-wa-ink"} style={{ animationDelay: `${i * 0.15}s` }} />)}
              </span>
            ) : (
              answer
            )}
          </span>
        </span>
        <Cat happy={happy} pets={pets} />
        <span className={hint}>
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Elus kucingnya", "Pet the cat")}
        </span>
      </button>
    </>
  );
}

const drawing = "h-36 w-40 overflow-visible";

function House() {
  return (
    <svg viewBox="-64 -104 128 112" aria-hidden="true" fill="none" className={drawing}>
      <ellipse cy="1" rx="54" ry="5" className="fill-street-off" opacity=".22" />
      <g className={css.house}>
        <g className={css.hop}>
          {[0, 1, 2].map((i) => <circle key={i} cx="29" cy="-88" r="4" className={"moves fill-street-far " + css.smoke} style={{ transformOrigin: "29px -88px", animationDelay: `${i * -1.65}s` }} />)}
          <path d="M23-86H35V-58H23Z" className="fill-street-far" />
          <path d="M-46 0V-50L0-82 46-50V0Z" className="fill-street-near" />
          <path d="M-57-46 0-87 57-46" className="stroke-gold-500" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cy="-60" r="5" className="fill-street-light" />
          {/* windows, which look like eyes */}
          {[-29, 29].map((x) => (
            <g key={x} transform={`translate(${x} -32)`}>
              <rect x="-10" y="-10" width="20" height="20" rx="4" className="fill-street-light" />
              <g className={css.look}>
                <circle cx="1.500" r="4.500" className={"moves fill-street-off " + css.eye} />
              </g>
            </g>
          ))}
          {/* the doorway, a tenant peeking out, and the door over both */}
          <clipPath id="faq-doorway"><path d="M-13 0V-24A13 13 0 0 1 13-24V0Z" /></clipPath>
          <g clipPath="url(#faq-doorway)">
            <path d="M-13 0V-38H13V0Z" className="fill-street-light" />
            <g className={css.tenant}>
              <path d="M-5 0C-5-10-2-13 3-13S12-10 12 0Z" className="fill-tree-top" />
              <circle cx="3" cy="-19" r="6.500" fill="#e9c4a0" />
              <path d="M-4-20C-4-30 10-30 10-20 6-24 1-24-4-20Z" className="fill-street-off" />
            </g>
            <g className={css.door}>
              <path d="M-13 0V-38H13V0Z" className="fill-gold-500" />
              <circle cx="7" cy="-15" r="2" className="fill-street-off" />
            </g>
          </g>
          {/* sandals by the door: this is a kos */}
          <path d="M20-2H27M31-2H38" className="stroke-gold-400" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

function Cat({ happy, pets }: { happy: boolean; pets: number }) {
  const line = "stroke-on-gold";
  return (
    <svg viewBox="-44 -82 96 84" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" className={drawing}>
      <ellipse cx="2" cy="0" rx="34" ry="3.500" className="fill-street-off" opacity=".22" />
      {/* the tail, three joints, each moving a little after the one before */}
      <g transform="translate(14 -6)" className="stroke-gold-500" strokeWidth="7.500">
        <g className={"moves " + css.joint}>
          <path d="M0 0Q8 3 14-2" />
          <g transform="translate(14 -2)">
            <g className={"moves " + css.joint} style={{ animationDelay: "-1.55s" }}>
              <path d="M0 0Q6-4 6-11" />
              <g transform="translate(6 -11)">
                <g className={"moves " + css.joint} style={{ animationDelay: "-1.2s" }}>
                  <path d="M0 0Q0-6-4-10" />
                  <path d="M-3-8.500-4-10" className="stroke-street-light" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
      <g className={"moves " + css.breathe}>
        <path d="M-17 0C-22-17-14-35 0-35S22-17 17 0Z" className="fill-gold-500" />
        <path d="M13-22 17-20M15-15 19-14" className={line} strokeWidth="1.800" opacity=".4" />
        <ellipse cx="0" cy="-13" rx="8.500" ry="11" className="fill-street-light" />
        <ellipse cx="8" cy="-2.500" rx="6" ry="3.500" className="fill-street-light" />
        {/* its phone, and the paw that taps it */}
        <g transform="rotate(-8 -24 -8)">
          <rect x="-30" y="-19" width="12" height="19" rx="2.500" className="fill-street-off stroke-street-near" strokeWidth=".8" />
          <rect x="-28.500" y="-16.500" width="9" height="13" rx="1" fill="#bfe6df" />
        </g>
        <g className={css.paw}>
          <path d="M-8-19Q-14-17-18-10" className="stroke-gold-500" strokeWidth="7.500" />
          <path d="M-17-12-18-10" className="stroke-street-light" strokeWidth="7" />
        </g>
        <g transform="translate(0 -40)">
          <g className={css.head}>
            <g className={"moves " + css.tilt}>
              <path d="M-15-8-15.500-25-3-17Z" className="fill-gold-500 stroke-gold-500" strokeWidth="2" />
              <path d="M-12.500-13-13-20-7-16Z" className="fill-street-light" />
              <g className={"moves " + css.ear}>
                <path d="M15-8 15.500-25 3-17Z" className="fill-gold-500 stroke-gold-500" strokeWidth="2" />
                <path d="M12.500-13 13-20 7-16Z" className="fill-street-light" />
              </g>
              <path d="M-13 3-24 1M-13 5-23 7M13 3 24 1M13 5 23 7" className="stroke-gold-500" strokeWidth="1" opacity=".8" />
              <path d="M-18-4C-18-15-10-19 0-19S18-15 18-4C18 6 9 10 0 10S-18 6-18-4Z" className="fill-gold-500" />
              <path d="M-4-16.500V-12M0-17V-11M4-16.500V-12" className={line} strokeWidth="1.800" opacity=".4" />
              <ellipse cy="4" rx="7" ry="4.500" className="fill-street-light" />
              {happy ? (
                <path d="M-11-2Q-7.500-7-4-2M4-2Q7.500-7 11-2" className="stroke-street-off" strokeWidth="1.800" />
              ) : (
                [-7.5, 7.5].map((x) => (
                  <g key={x} className={"moves " + css.eye}>
                    <ellipse cx={x} cy="-3" rx="2.600" ry="3.400" className="fill-street-off" />
                    <circle cx={x + 0.9} cy="-4.300" r=".9" fill="#fff" />
                  </g>
                ))
              )}
              <path d="M-1.700 1.500H1.700L0 3.300Z" className="fill-street-off stroke-street-off" strokeWidth=".8" />
              <path d="M0 3.500Q-1.500 6-3.500 5M0 3.500Q1.500 6 3.500 5" className="stroke-street-off" strokeWidth="1.100" />
            </g>
          </g>
        </g>
        <path d="M-11-31Q0-26 11-31" className="stroke-emerald-700" strokeWidth="3.500" />
        <circle cy="-26.500" r="2.600" className="fill-gold-400 stroke-street-off" strokeWidth=".6" />
      </g>
      {pets > 0 && (
        <g key={pets}>
          {[[-20, -66, 0], [22, -70, 0.18], [4, -76, 0.36]].map(([x, y, late]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <path d="M0 4C-6 0-5-4-2.500-4-1-4 0-2.500 0-2.500S1-4 2.500-4C5-4 6 0 0 4Z" fill="#dd7f6e" className={css.heart} style={{ animationDelay: `${late}s` }} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
