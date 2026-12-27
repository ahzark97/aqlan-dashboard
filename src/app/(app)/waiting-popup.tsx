"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

// What happens next, in the popup and on the Dashboard.
export function WaitSteps() {
  const t = useT();
  const steps = [
    t("Admin Kozin memeriksa pendaftaran Anda.", "The Kozin admin looks at your sign-up."),
    t("Begitu dibuka, Anda dapat email dan semua halaman bisa dipakai.", "Once you're let in, you get an email and every page opens."),
    t("Masa coba baru dihitung sejak hari itu. Belum ada yang perlu dibayar.", "A trial only starts counting that day. There's nothing to pay yet."),
  ];
  return (
    <ol className="mt-5 space-y-3 text-left">
      {steps.map((s, i) => (
        <li key={s} className="flex gap-3">
          <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-on-gold">{i + 1}</span>
          <span className="pt-0.5 text-sm leading-relaxed text-stone-700">{s}</span>
        </li>
      ))}
    </ol>
  );
}

// While a new owner waits to be let in (docs/SIGNUP-HOLD-SPEC.md): what
// happens next. Shown once an invite is made, or when they're done here.
// `invited`: the link still has to be sent, so closing leads back to it.
export function WaitingPopup({ invited, onClose }: { invited?: string; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} onClose={onClose} aria-labelledby="tunggu-judul" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-stone-900 shadow-2xl backdrop:bg-black/60 sm:p-8">
      <Pic name="door" className="mx-auto h-20 w-20" />
      <h2 id="tunggu-judul" className="mt-3 text-center text-2xl">{t("Tinggal menunggu dibukakan", "Now just wait to be let in")}</h2>
      {invited && <p className="mt-2 text-center text-stone-600">{t(`Undangan untuk ${invited} sudah jadi.`, `The invite for ${invited} is ready.`)}</p>}
      <WaitSteps />
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {invited && <button type="button" autoFocus onClick={() => box.current?.close()} className="key key-teal key-small min-h-11 rounded-xl px-5 font-semibold">{t(`Kirim tautan ke ${invited}`, `Send ${invited} the link`)}</button>}
        <button type="button" autoFocus={!invited} onClick={() => { box.current?.close(); if (!invited) router.push("/"); }} className={"key key-small min-h-11 rounded-xl px-5 font-semibold " + (invited ? "key-plain" : "key-teal")}>{invited ? t("Tutup", "Close") : t("Mengerti", "Got it")}</button>
      </div>
    </dialog>
  );
}
