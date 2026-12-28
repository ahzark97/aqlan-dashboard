"use client";

import { waChat } from "@/lib/wa-link";
import { useState } from "react";
import { Check, Download, Images, Users } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { WhatsAppLogo } from "@/components/wa-chat";
import { useAsk } from "@/components/popup";
import type { KosPhoto } from "./load-photos";

const green = "key key-green key-small inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold sm:flex-none";

// The clipboard only takes PNG pictures.
async function png(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  return new Promise((yes, no) => canvas.toBlob((b) => (b ? yes(b) : no(new Error("png"))), "image/png"));
}

// Photos can't travel in a WhatsApp link. A phone shares them with the text. A
// computer copies them: the chat opens with the text in it, and the owner
// pastes the photo there.
export function SendPhotos({ photos, text, to, onSent }: { photos: KosPhoto[]; text: string; to: string; onSent: () => void }) {
  const t = useT();
  const [files, setFiles] = useState<File[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null); // on a computer: the photo on the clipboard
  const [steps, setSteps] = useState(false);
  const get = async () => {
    if (files) return files;
    const list = await Promise.all(photos.map(async (p, i) => {
      const r = await fetch(p.url);
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      return new File([b], `foto-kos-${i + 1}.${p.name.split(".").pop()}`, { type: b.type });
    }));
    setFiles(list);
    return list;
  };
  const failed = () => setNote(t("Foto belum bisa dibuka. Muat ulang halaman, lalu coba lagi.", "The photos couldn't be opened. Reload the page and try again."));

  async function copy(i: number) {
    setNote(null);
    setBusy(true);
    try {
      // The promise goes in at once: waiting first would cost the browser's permission.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": get().then((l) => png(l[i])) })]);
      setCopied(i);
    } catch {
      setCopied(null);
      setNote(t("Browser ini tidak bisa menyalin foto. Pakai Unduh, lalu seret fotonya ke chat.", "This browser can't copy photos. Use Download, then drag them into the chat."));
    } finally {
      setSteps(true);
      setBusy(false);
    }
  }

  async function download() {
    try {
      for (const f of await get()) {
        const a = document.createElement("a"), url = URL.createObjectURL(f);
        a.href = url; a.download = f.name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch { failed(); }
  }

  async function go() {
    if (!matchMedia("(pointer: coarse)").matches) return copy(0);
    setNote(null);
    setBusy(true);
    try {
      const list = await get();
      // WhatsApp sometimes drops the text beside photos, so it is on the clipboard too.
      await navigator.clipboard?.writeText(text).catch(() => {});
      if (!navigator.canShare?.({ files: list })) return void setSteps(true);
      await navigator.share({ files: list, text });
      setNote(t("Teksnya juga sudah disalin. Kalau tidak ikut terkirim, tempel di chat.", "The text is copied too. If it didn't come along, paste it in the chat."));
      onSent();
    } catch (e) {
      const why = e instanceof DOMException ? e.name : "";
      if (why === "NotAllowedError") setNote(t("Foto siap. Ketuk sekali lagi untuk mengirim.", "Photos ready. Tap once more to send."));
      else if (why !== "AbortError") failed();
    } finally {
      setBusy(false);
    }
  }

  if (steps) return (
    <div className="w-full space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <ul className="flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <li key={p.name}>
            <button type="button" disabled={busy} aria-pressed={copied === i} onClick={() => copy(i)} className={"key key-small flex min-h-14 items-center gap-2 rounded-lg p-1.5 pr-3 text-left text-sm font-semibold " + (copied === i ? "key-teal key-down" : "key-plain")}>
              {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
              <img src={p.url} alt="" className="h-11 w-11 rounded-md object-cover" />
              {copied === i ? <><Check className="h-4 w-4" aria-hidden="true" />{t("Tersalin", "Copied")}</> : photos.length > 1 ? t(`Salin foto ${i + 1}`, `Copy photo ${i + 1}`) : t("Salin foto", "Copy photo")}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm text-stone-700">
        {note ?? t("Buka chatnya, tekan Ctrl+V (Mac: ⌘V) untuk menempel fotonya, lalu kirim. Teksnya sudah ada di chat.", "Open the chat, press Ctrl+V (Mac: ⌘V) to paste the photo, then send. The text is already in the chat.")}
        {photos.length > 1 && !note && " " + t("Foto berikutnya: kembali ke sini, salin, lalu tempel lagi.", "For the next one, come back here, copy it and paste again.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={waChat(to, text)} target="_blank" rel="noopener noreferrer" onClick={onSent} className={green}><WhatsAppLogo className="h-4 w-4" />{to ? t("Buka chat", "Open the chat") : t("Buka WhatsApp, pilih kontak", "Open WhatsApp, pick a contact")}</a>
        <button type="button" onClick={download} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"><Download className="h-4 w-4" aria-hidden="true" />{photos.length > 1 ? t("Unduh semua", "Download all") : t("Unduh", "Download")}</button>
      </div>
    </div>
  );
  return (
    <>
      <button type="button" disabled={busy} onClick={go} className={green}><Images className="h-4 w-4" aria-hidden="true" />{busy ? t("Menyiapkan…", "Preparing…") : t(`Kirim ${photos.length} foto dan teks`, `Send ${photos.length} photo${photos.length === 1 ? "" : "s"} and text`)}</button>
      {note && <p role="status" className="basis-full text-sm text-stone-700">{note}</p>}
    </>
  );
}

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
