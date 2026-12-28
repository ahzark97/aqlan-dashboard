"use client";

import { waChat } from "@/lib/wa-link";
import { useState } from "react";
import { Check, Users } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { WhatsAppLogo } from "@/components/wa-chat";
import { useAsk } from "@/components/popup";

const green = "key key-green key-small inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold sm:flex-none";

// Everyone, one after another: WhatsApp has no "send to all" link, and one chat
// at a time is what keeps the owner's number safe.
export function SendAll({ people, onSent }: { people: { id: string; name: string; room: string; phone: string; text: string }[]; onSent: () => void }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [done, setDone] = useState<string[]>([]);
  const next = people.find((p) => !done.includes(p.id));
  return (
    <div className="w-full space-y-2">
      <div className="flex items-center gap-3">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200"><span className="block h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${(done.length / Math.max(1, people.length)) * 100}%` }} /></span>
        <span aria-live="polite" className="text-sm font-semibold tabular-nums text-stone-700">{t(`${done.length} dari ${people.length}`, `${done.length} of ${people.length}`)}</span>
      </div>
      {next ? (
        <div className="flex flex-wrap gap-2">
          <a href={waChat(next.phone, next.text)} target="_blank" rel="noopener noreferrer" onClick={() => { setDone([...done, next.id]); onSent(); }} className={green}><WhatsAppLogo className="h-4 w-4" />{t(`Kirim ke ${next.name.split(" ")[0]}, ${next.room}`, `Send to ${next.name.split(" ")[0]}, ${next.room}`)}</a>
          <button type="button" onClick={() => setDone([...done, next.id])} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Lewati", "Skip")}</button>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><Check className="h-4 w-4" aria-hidden="true" />{t("Semua penghuni sudah dilalui.", "That was everyone.")}</p>
      )}
      <p className="text-xs text-stone-600">
        {t("Satu ketukan untuk satu orang: WhatsApp terbuka dengan nama dan kamar yang sudah terisi, Anda tekan kirim, lalu kembali ke sini.", "One tap per person: WhatsApp opens with the name and room filled in, you press send and come back here.")}{" "}
        {done.length > 0 && <button type="button" onClick={() => ask({ title: t("Mulai lagi dari awal?", "Start over?"), body: t("Hitungannya kembali ke nol. Pesan yang sudah terkirim tidak berubah.", "The count goes back to zero. Messages already sent don't change."), yes: t("Ya, mulai lagi", "Yes, start over"), danger: false, run: () => setDone([]) })} className="font-semibold text-emerald-800 underline">{t("Mulai lagi", "Start over")}</button>}
      </p>
      {popup}
    </div>
  );
}

// A group: WhatsApp can't open one with the text in it, so the owner picks it
// in WhatsApp, or opens the saved link and pastes.
export function SendGroup({ text, link, onSent }: { text: string; link: string; onSent: () => void }) {
  const t = useT();
  return (
    <>
      <a href={waChat(null, text)} target="_blank" rel="noopener noreferrer" onClick={onSent} className={green}><WhatsAppLogo className="h-4 w-4" />{t("Buka WhatsApp, pilih grup", "Open WhatsApp, pick the group")}</a>
      {link && <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => { navigator.clipboard?.writeText(text).catch(() => {}); onSent(); }} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"><Users className="h-4 w-4" aria-hidden="true" />{t("Salin teks, buka grup", "Copy the text, open the group")}</a>}
    </>
  );
}
