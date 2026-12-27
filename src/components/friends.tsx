"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/components/lang-provider";
import stage from "@/app/landing/3d/stage.module.css";
import css from "./friends.module.css";

const Friend3D = dynamic(() => import("./friend-3d"), { ssr: false });

// A kos house and its cat, for the moments when there is nothing (or hardly anything) left to do:
// the house asks, the cat answers. Two still pictures until someone points at
// or taps them; only then does the 3D load, so the Dashboard stays fast. The
// first line must be true wherever this is shown.
const ASPECT = { home: 1.1, cat: 1.1 }; // as in 3d/home.json and cat.json
const TYPING = 1100, PURR = 1600; // ms

// left: how many bills are still open; none unless said.
export function Friends({ of, left = 0 }: { of: "bills" | "tasks"; left?: number }) {
  const t = useT();
  const [n, setN] = useState(0);
  const [awake, setAwake] = useState(false);
  const [mood, setMood] = useState<"rest" | "typing" | "happy">("rest");
  const [pets, setPets] = useState(0);
  const chats: [string, string][] = of === "bills"
    ? [
        left > 0
          ? [t("Masih banyak yang perlu ditagih?", "Many left to collect?"), t(`Tinggal ${left} tagihan. Habis itu aku tidur.`, `Just ${left} bill${left === 1 ? "" : "s"}. Then I'll nap.`)]
          : [t("Ada yang belum bayar minggu ini?", "Anyone left to collect from this week?"), t("Tidak ada. Aku tidur dulu.", "Nobody. I'm off for a nap.")],
        [t("Bulan ini untungnya berapa?", "How much did we make this month?"), t("Lihat angka Sisa di bawah.", "Look for Left over, further down.")],
        [t("Kamar mana yang kosong?", "Which rooms are empty?"), t("Cek peta kamar. Satu buatku?", "Check the room map. One for me?")],
      ]
    : [
        [t("Masih ada yang perlu dikerjakan?", "Anything left to do?"), t("Tidak ada. Semua beres.", "Nothing. All done.")],
        [t("Kalau ada barang rusak?", "And if something breaks?"), t("Catat di Fasilitas, nanti muncul di sini.", "Log it in Facilities and it shows up here.")],
      ];
  const [question, answer] = chats[n % chats.length];

  useEffect(() => {
    if (mood === "rest") return;
    const done = setTimeout(() => setMood("rest"), mood === "typing" ? TYPING : PURR);
    return () => clearTimeout(done);
  }, [mood, n, pets]);

  const wake = () => setAwake(true);
  const bubble = css.pop + " max-w-full rounded-2xl px-3 py-2 text-sm font-medium leading-snug ";
  return (
    <div className="mx-auto flex max-w-md items-end justify-center gap-3 px-4 pt-4" onPointerEnter={wake} onFocus={wake}>
      <button type="button" onClick={() => { wake(); setN(n + 1); setMood("typing"); }} aria-label={t("Tanya lagi", "Ask another question")} className="flex w-1/2 cursor-pointer flex-col items-center gap-1 rounded-2xl">
        <span key={n} className={bubble + "rounded-br-sm bg-stone-100 text-stone-800"}>{question}</span>
        <Picture name="home" awake={awake} act={mood === "typing" ? 1 : 0} times={n} />
      </button>
      <button type="button" onClick={() => { wake(); setPets(pets + 1); setMood("happy"); }} aria-label={t("Elus kucingnya", "Pet the cat")} className="flex w-1/2 cursor-pointer flex-col items-center gap-1 rounded-2xl">
        <span key={`${n}${mood}`} aria-live="polite" className={bubble + "rounded-bl-sm bg-wa-bubble text-wa-ink"}>
          {mood === "happy" ? "Prrr…" : mood === "typing" ? (
            <span className="flex h-5 items-center gap-1" aria-label={t("Kucing sedang mengetik", "The cat is typing")}>
              {[0, 1, 2].map((i) => <span key={i} className={css.dot + " h-1.5 w-1.5 rounded-full bg-wa-ink"} style={{ animationDelay: `${i * 0.15}s` }} />)}
            </span>
          ) : answer}
        </span>
        <Picture name="cat" awake={awake} act={mood === "happy" ? 2 : mood === "typing" ? 1 : 0} times={pets} />
      </button>
    </div>
  );
}

function Picture({ name, awake, act, times }: { name: "home" | "cat"; awake: boolean; act: number; times: number }) {
  const [live, setLive] = useState(false);
  const onLive = useCallback(() => setLive(true), []);
  return (
    <span className="relative block w-28 sm:w-32" style={{ aspectRatio: ASPECT[name] }}>
      <span aria-hidden="true" className={`${stage.poster} ${stage[name]} absolute inset-0 transition-opacity duration-300 ${live ? "opacity-0 delay-300" : ""}`} />
      {awake && <Friend3D name={name} act={act} times={times} onLive={onLive} />}
    </span>
  );
}
