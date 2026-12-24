"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, Lock, RotateCw } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import { SECTION, SectionHead } from "./section-head";
import css from "./story.module.css";

// Leans the card toward the mouse. Fingers are left alone, so scrolling on a
// phone never wobbles it.
function lean(e: PointerEvent<HTMLDivElement>) {
  if (e.pointerType !== "mouse") return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 9}deg`);
  e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - box.top) / box.height) * 9}deg`);
}
function settle(e: PointerEvent<HTMLDivElement>) {
  e.currentTarget.style.removeProperty("--rx");
  e.currentTarget.style.removeProperty("--ry");
}

// A row of choices, one picked.
function Picks({ label, items, on, pick }: { label: string; items: string[]; on: number; pick: (i: number) => void }) {
  return (
    <div role="group" aria-label={label} className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-2xl bg-seg p-1">
      {items.map((item, i) => (
        <button
          key={item}
          type="button"
          aria-pressed={on === i}
          onClick={() => pick(i)}
          className={"min-h-11 rounded-xl px-3 sm:px-4 text-sm font-semibold transition-colors " + (on === i ? "bg-key text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900")}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

const Hidden = () => <span aria-hidden="true" className="inline-block h-4 w-20 rounded-full bg-stone-400/50 blur-[3px]" />;

function Line({ name, note, tone }: { name: string; note: ReactNode; tone?: "late" }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-stone-100 px-4 py-3 text-sm">
      <span className="font-semibold text-stone-900">{name}</span>
      <span className={tone === "late" ? "font-semibold text-red-700" : "text-stone-600"}>{note}</span>
    </li>
  );
}

// The same three questions, answered by a notebook and by Kozin.
export function Notebook() {
  const t = useT();
  const [q, setQ] = useState(0);
  const [turned, setTurned] = useState(false);
  const cases: { ask: string; paper: string[]; sigh: string; answer: ReactNode; done: string }[] = [
    {
      ask: t("Siapa belum bayar?", "Who hasn't paid?"),
      paper: [t("Scroll chat, cari bukti transfer", "Scroll chats for transfer slips"), t("Cocokkan dengan buku", "Match them to the notebook"), t("Kamar 2-1… sudah? belum?", "Room 2-1… paid? not yet?")],
      sigh: t("Mau nagih, takut salah orang.", "Want to chase it, afraid to chase the wrong one."),
      answer: (
        <ul className="space-y-2">
          <Line name="2-1 · Sari & Budi" note={t("Telat 2 hari", "2 days late")} tone="late" />
          <Line name="3-1 · Rina" note={t("Belum bayar", "Not paid yet")} />
          <Line name="3-2 · Laras" note={t("Belum bayar", "Not paid yet")} />
        </ul>
      ),
      done: t("Langsung kelihatan. Pengingat WhatsApp tinggal diketuk.", "You see it at once. The WhatsApp reminder is one tap."),
    },
    {
      ask: t("Untung bulan ini?", "What did I make?"),
      paper: [t("Jumlahkan transfer satu-satu", "Add up transfers one by one"), t("Listrik ada di kertas lain", "Power bill is on another slip"), t("Gaji penjaga… lupa dicatat", "Caretaker's pay… never written down")],
      sigh: t("Akhirnya cuma dikira-kira.", "So you end up guessing."),
      answer: (
        <ul className="space-y-2">
          <Line name={t("Uang sewa masuk", "Rent received")} note={<Hidden />} />
          <Line name={t("Listrik, air, gaji", "Power, water, pay")} note={<Hidden />} />
          <Line name={t("Sisa bulan ini", "Left this month")} note={<Hidden />} />
        </ul>
      ),
      done: t("Sewa dikurangi biaya, dihitung sendiri.", "Rent minus costs, worked out for you."),
    },
    {
      ask: t("Kapan Ayu jatuh tempo?", "When is Ayu due?"),
      paper: [t("Balik-balik halaman", "Flip through the pages"), t("Cari tanggal dia masuk", "Hunt for the move-in date"), t("Tanggal 17… atau 7?", "The 17th… or the 7th?")],
      sigh: t("Beda penghuni, beda tanggal. Pusing.", "Every tenant has a different date."),
      answer: (
        <ul className="space-y-2">
          <Line name="2-4 · Ayu" note={t("Tiap tanggal 17", "Every 17th")} />
          <Line name="3-1 · Rina" note={t("Tiap tanggal 5", "Every 5th")} />
          <Line name="2-2 · Dewi" note={t("Tiap tanggal 28", "Every 28th")} />
        </ul>
      ),
      done: t("Tagihan dibuat otomatis, sesuai tanggal masing-masing.", "Bills are made on each tenant's own date."),
    },
  ];
  const now = cases[q];

  return (
    <section id="beda" className={SECTION}>
      <div className="mx-auto max-w-xl">
        <SectionHead title={t("Buku catatan, atau sekali lihat?", "The notebook, or one look?")}>
          {t("Pilih pertanyaan, lalu balik kartunya.", "Pick a question, then flip the card.")}
        </SectionHead>
        <Picks
          label={t("Pertanyaan", "Questions")}
          items={cases.map((c) => c.ask)}
          on={q}
          pick={(i) => {
            setQ(i);
            setTurned(false);
          }}
        />
        <div className={css.scene + " mt-8"} onPointerMove={lean} onPointerLeave={settle}>
          <div className={css.tilt}>
            <div className={css.turn + (turned ? " " + css.turned : "")}>
              <div inert={turned} className={`${css.face} ${css.paper} flex min-h-80 flex-col rounded-3xl py-5 pl-14 pr-5`}>
                <p className="text-xs font-bold uppercase tracking-wider opacity-60">{t("Cara buku catatan", "The notebook way")}</p>
                <ul className={css.scribble + " mt-3 text-[0.95rem] sm:text-lg"}>
                  {now.paper.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className={`${css.lift} mt-auto pt-4 font-semibold text-[#9a3b30]`}>{now.sigh}</p>
              </div>
              <div inert={!turned} className={`${css.face} ${css.back} slab flex min-h-80 flex-col rounded-3xl bg-white p-5`}>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-600">
                  <Check aria-hidden="true" className="h-4 w-4 text-emerald-700" />
                  {t("Cara Kozin", "The Kozin way")}
                </p>
                <div className={css.lift + " mt-4"}>{now.answer}</div>
                <p className="mt-auto pt-4 font-semibold text-stone-900">{now.done}</p>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-7 text-center">
          <button type="button" onClick={() => setTurned(!turned)} className="key key-gold inline-flex min-h-12 items-center gap-2 rounded-xl px-6 font-semibold">
            <RotateCw aria-hidden="true" className="h-4 w-4" />
            {turned ? t("Balik ke buku", "Back to the notebook") : t("Balik ke Kozin", "Flip to Kozin")}
          </button>
        </p>
        <p className="mt-3 text-center text-xs opacity-60">{t("Data contoh.", "Sample data.")}</p>
      </div>
    </section>
  );
}

// Who can see what. The answers follow the database rules (supabase/migrations):
// money and ID photos are owner-only, and each kos sees only its own rows.
export function Safety() {
  const t = useT();
  const [who, setWho] = useState(0);
  const roles = [
    { name: t("Anda, pemilik", "You, the owner"), sees: [true, true, true, true], line: t("Semua urusan kos Anda, di satu akun.", "Everything about your kos, in one account.") },
    { name: t("Staf", "Your staff"), sees: [true, true, false, false], line: t("Bisa bantu urus kamar. Uang dan KTP tetap tertutup.", "They help with rooms. Money and ID photos stay closed.") },
    { name: t("Pemilik kos lain", "Another kos owner"), sees: [false, false, false, false], line: t("Tidak bisa melihat apa pun dari kos Anda.", "They can't see anything from your kos.") },
  ];
  const things: [string, string][] = [
    ["rooms", t("Kamar & penghuni", "Rooms & tenants")],
    ["repairs", t("Fasilitas & perbaikan", "Facilities & repairs")],
    ["wallet", t("Angka uang", "Money figures")],
    ["shield", t("Foto KTP", "ID photos")],
  ];
  const now = roles[who];

  return (
    <section id="aman" className={SECTION}>
      <div className="mx-auto max-w-3xl">
        <SectionHead title={t("Tiap orang cuma lihat yang perlu.", "Everyone sees only what they need.")}>
          {t("Anda menyimpan KTP penghuni. Coba lihat siapa bisa membuka apa.", "You hold your tenants' ID cards. See who can open what.")}
        </SectionHead>
        <Picks label={t("Lihat sebagai", "View as")} items={roles.map((r) => r.name)} on={who} pick={setWho} />
        <ul className={css.scene + " mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4"}>
          {things.map(([pic, label], i) => {
            const open = now.sees[i];
            return (
              <li key={pic} onPointerMove={lean} onPointerLeave={settle}>
                <div className={css.tilt + " h-full"}>
                  <div className={css.turn + " h-full" + (open ? "" : " " + css.turned)} style={{ transitionDelay: `${i * 90}ms` }}>
                    <div aria-hidden={!open} className={`${css.face} slab flex flex-col items-center gap-2 rounded-3xl bg-white p-4 text-center`}>
                      <Pic name={pic} className={css.lift + " h-20 w-20"} />
                      <span className="text-sm font-semibold leading-tight text-stone-900">{label}</span>
                      <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        {t("Terlihat", "Visible")}
                      </span>
                    </div>
                    <div aria-hidden={open} className={`${css.face} ${css.back} flex flex-col items-center gap-2 rounded-3xl bg-stone-200 p-4 text-center`}>
                      <span className={css.lift + " flex h-20 w-20 items-center justify-center rounded-full bg-stone-300"}>
                        <Lock aria-hidden="true" className="h-8 w-8 text-stone-700" />
                      </span>
                      <span className="text-sm font-semibold leading-tight text-stone-700">{label}</span>
                      <span className="mt-auto text-xs font-semibold text-stone-600">{t("Terkunci", "Locked")}</span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className="mt-7 text-center text-lg font-semibold">{now.line}</p>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm opacity-75">
          {t(
            "Foto KTP disimpan tertutup, bukan tautan publik, dan dihapus 3 bulan setelah penghuni keluar saat Anda membuka Dashboard. ",
            "ID photos are stored privately, never at a public link, and deleted 3 months after move-out when you open the Dashboard. ",
          )}
          <Link href="/privasi" className="font-semibold underline">
            {t("Kebijakan privasi", "Privacy policy")}
          </Link>
        </p>
      </div>
    </section>
  );
}
