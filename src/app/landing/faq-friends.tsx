"use client";

import { useState } from "react";
import { useT } from "@/components/lang-provider";
import { Thing } from "@/components/street-things";

// The two chatting beside the questions on a computer, where the page is
// empty: a kos house asks, the kos cat answers. A tap on either brings the
// next exchange. Just for fun: nothing here is needed to use the page, so
// phones, which have no room beside the list, do without. They belong inside
// a "relative" box around the list and stay where they are.
export function FaqFriends() {
  const t = useT();
  const [n, setN] = useState(0);
  const chats: [string, string][] = [
    [t("Kak, WiFi mati?", "Hey, is the WiFi down?"), t("Coba cabut, colok lagi. Miaw.", "Unplug it, plug it back in. Meow.")],
    [t("Jemuranku ke mana, ya?", "Where did my laundry go?"), t("Hangat. Aku tidur di atasnya.", "It was warm. I slept on it.")],
    [t("Siapa yang pakai sandalku?", "Who took my sandals?"), t("Bukan aku. Kakiku empat.", "Not me. I have four feet.")],
    [t("Boleh bawa kucing?", "Are cats allowed?"), t("Harus boleh.", "They have to be.")],
    [t("Token listrik habis lagi!", "Out of electricity again!"), t("Aku bisa lihat dalam gelap.", "I can see in the dark.")],
    [t("Besok tanggal berapa?", "What's the date tomorrow?"), t("Tanggal bayar sewa.", "Rent day.")],
  ];
  const [ask, reply] = chats[n];
  const next = () => setN((n + 1) % chats.length);
  const friend = "group/f absolute hidden w-40 cursor-pointer select-none flex-col gap-3 text-left min-[1180px]:flex xl:w-44";
  const bubble = "rounded-2xl px-3.5 py-2.5 text-sm font-semibold leading-snug shadow-sm";
  const drawing = "h-28 w-32 transition-transform duration-200 motion-safe:group-hover/f:-rotate-3 motion-safe:group-active/f:scale-95";
  return (
    <>
      <button type="button" onClick={next} className={friend + " right-full top-4 mr-5 items-end xl:mr-6"}>
        <span className={bubble + " rounded-br-sm bg-white text-stone-800 ring-1 ring-stone-200"}>{ask}</span>
        <svg viewBox="-58 -88 116 90" aria-hidden="true" className={drawing}>
          <Thing kind="house" x={0} y={0} size={1} />
          <circle cx="-22" cy="-27" r="3.6" className="moves blink fill-street-off" />
          <circle cx="26" cy="-27" r="3.6" className="moves blink fill-street-off" />
        </svg>
        <span className="w-32 text-center text-xs font-semibold text-air-soft">{t("Ketuk untuk lanjut", "Tap for more")}</span>
      </button>
      <button type="button" onClick={next} className={friend + " left-full top-28 ml-5 items-start xl:ml-6"}>
        <span key={n} className={bubble + " friend-reply rounded-bl-sm bg-wa-bubble text-wa-ink"}>{reply}</span>
        <svg viewBox="-27 -56 64 58" aria-hidden="true" className={drawing}>
          <Thing kind="cat" x={0} y={0} size={1} />
        </svg>
      </button>
    </>
  );
}
