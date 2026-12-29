"use client";

import { useOptimistic, useState, useTransition } from "react";
import { DoorOpen } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { letIn, setCloseOpen, setHold } from "./actions";

export function LetIn({ id, name }: { id: string; name: string }) {
  const t = useT();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  return (
    <span className="flex flex-col items-start gap-1">
      <button type="button" disabled={busy} aria-label={t(`Izinkan ${name} masuk`, `Let ${name} in`)} onClick={() => ask({ title: t(`Izinkan ${name} masuk?`, `Let ${name} in?`), body: t("Semua halaman Kozin langsung terbuka untuknya, masa coba 14 harinya mulai hari ini, dan ia dikabari lewat email.", "Every page of Kozin opens for them, their 14-day trial starts today, and they get an email."), yes: t("Ya, izinkan", "Yes, let in"), danger: false, run: () => start(async () => setError(await letIn(id))) })} className="key key-teal key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
        <DoorOpen className="h-4 w-4" aria-hidden="true" />
        {busy ? t("Membuka…", "Opening…") : t("Izinkan masuk", "Let in")}
      </button>
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
      {popup}
    </span>
  );
}

export function HoldSwitch({ on }: { on: boolean }) {
  const t = useT();
  return <Flip on={on} save={setHold} danger={on}
    ask={on ? t("Biarkan pendaftar baru langsung masuk?", "Let new sign-ups straight in?") : t("Pendaftar baru harus menunggu izin?", "Make new sign-ups wait for a yes?")}
    why={on
      ? t("Siapa pun yang mendaftar di kozin.id langsung bisa memakai Kozin, tanpa Anda periksa dulu. Yang sudah menunggu tetap di antrean.", "Anyone who signs up on kozin.id can use Kozin right away, without you checking. Whoever is waiting stays in the queue.")
      : t("Mulai sekarang setiap pendaftar baru menunggu di antrean ini sampai Anda izinkan.", "From now on every new sign-up waits in this queue until you let them in.")}
    yes={on ? t("Ya, langsung masuk", "Yes, straight in") : t("Ya, pakai antrean", "Yes, use the queue")}
    title={t("Pendaftar baru menunggu izin", "New sign-ups wait for a yes")}
    note={(x) => x ? t("Mereka bisa setup dan undang staf dulu, lalu menunggu di sini.", "They can set up and invite staff first, then wait here.") : t("Mati: pendaftar baru langsung masuk. Yang sudah menunggu tetap di antrean.", "Off: new sign-ups go straight in. Whoever is waiting stays in the queue.")} />;
}

// asked: how many owners are waiting for their deletion date.
export function CloseSwitch({ on, asked }: { on: boolean; asked: number }) {
  const t = useT();
  const waiting = asked ? " " + t(`${asked} akun sudah meminta.`, `${asked} account${asked === 1 ? " has" : "s have"} asked.`) : "";
  return <Flip on={on} save={setCloseOpen} danger={!on}
    ask={on ? t("Tutup hapus akun untuk semua pemilik?", "Stop account deletion for all owners?") : t("Buka hapus akun untuk semua pemilik?", "Open account deletion to all owners?")}
    why={(on
      ? t("Tombolnya hilang dan tidak ada akun yang dihapus. Pemilik diarahkan menulis ke info@kozin.id. Permintaan lewat email tetap harus Anda layani: menghapus data adalah hak mereka menurut UU PDP.", "The button goes away and no account is deleted. Owners are pointed to info@kozin.id. You still have to act on emailed requests: deletion is their right under the PDP Law.")
      : t("Pemilik bisa meminta sendiri, dengan jeda 14 hari. Setelah itu data, foto, dan login kosnya benar-benar dihapus dan tidak bisa dikembalikan. Yang sudah meminta sebelumnya mendapat minimal 3 hari lagi.", "Owners can ask for it themselves, with a 14-day wait. After that their kos's data, photos and logins are really deleted and can't be brought back. Whoever asked before gets at least 3 more days.")) + waiting}
    yes={on ? t("Ya, tutup", "Yes, stop it") : t("Ya, buka", "Yes, open it")}
    title={t("Pemilik bisa menghapus akunnya", "Owners can delete their account")}
    note={(x) => (x ? t("Nyala: ada jeda 14 hari sebelum benar-benar dihapus.", "On: there's a 14-day wait before anything is deleted.") : t("Mati: tombolnya tidak ada, dan tidak ada akun yang dihapus.", "Off: there's no button, and no account is deleted.")) + waiting} />;
}

function Flip({ on, save, danger, ask: question, why, yes, title, note }: { on: boolean; save: (on: boolean) => Promise<string | null>; danger: boolean; ask: string; why: string; yes: string; title: string; note: (on: boolean) => string }) {
  const [shown, show] = useOptimistic(on);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  const flip = () => ask({ title: question, body: why, yes, danger, run: () => start(async () => { show(!on); setError(await save(!on)); }) });
  return (
    <>
      <button type="button" role="switch" aria-checked={shown} onClick={flip} className="flex min-h-11 w-full items-center gap-3 text-left">
        <span aria-hidden="true" className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors " + (shown ? "bg-emerald-600" : "bg-stone-300")}><span className={"absolute top-0.5 h-5 w-5 rounded-full bg-snow shadow transition-all " + (shown ? "left-[1.375rem]" : "left-0.5")} /></span>
        <span>
          <span className="block text-sm font-semibold text-stone-900">{title}</span>
          <span className="block text-sm text-stone-600">{note(shown)}</span>
        </span>
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      {popup}
    </>
  );
}
