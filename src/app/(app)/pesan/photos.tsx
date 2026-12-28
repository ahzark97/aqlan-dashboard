"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, Copy, Download, ImagePlus, Share2, Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { shrinkImage } from "@/lib/shrink-image";
import { PHOTO_MAX } from "@/lib/wa-library";
import { addKosPhoto, deleteKosPhoto } from "./photo-actions";
import type { KosPhoto } from "./load-photos";

const noop = () => () => {};
const touch = () => matchMedia("(pointer: coarse)").matches;

// The clipboard only takes PNG pictures.
async function png(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  return new Promise((yes, no) => canvas.toBlob((b) => (b ? yes(b) : no(new Error("png"))), "image/png"));
}

function save(f: File) {
  const a = document.createElement("a"), url = URL.createObjectURL(f);
  a.href = url; a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Photos of the kos, kept here to send by hand: WhatsApp takes no photos from a
// link, so the text goes first and then the photo is pasted (computer) or
// shared (phone). They save as soon as they are added.
export function Photos({ photos }: { photos: KosPhoto[] }) {
  const t = useT();
  const phone = useSyncExternalStore(noop, touch, () => false);
  const [ask, popup] = useAsk();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const files = useRef(new Map<string, Promise<File>>());

  const add = (list: File[]) => start(async () => {
    setError(null);
    for (const file of list) {
      const form = new FormData();
      form.set("photo", await shrinkImage(file));
      const problem = await addKosPhoto(form);
      if (problem) return setError(problem);
    }
  });

  // Fetched once; a second tap has the file at hand, which a phone needs to share it.
  const get = (p: KosPhoto): Promise<File> => {
    const had = files.current.get(p.name);
    if (had) return had;
    const made = fetch(p.url).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      return new File([b], `foto-kos-${photos.indexOf(p) + 1}.${p.name.split(".").pop()}`, { type: b.type });
    });
    made.catch(() => files.current.delete(p.name));
    files.current.set(p.name, made);
    return made;
  };
  const failed = () => setError(t("Foto belum bisa dibuka. Muat ulang halaman, lalu coba lagi.", "The photo couldn't be opened. Reload the page and try again."));

  async function copy(p: KosPhoto) {
    setError(null);
    try {
      // The promise goes in at once: waiting first would cost the browser's permission.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": get(p).then(png) })]);
      setCopied(p.name);
      setNote(t("Foto tersalin. Buka chat WhatsApp-nya, lalu tekan Ctrl+V (Mac: ⌘V).", "Photo copied. Open the WhatsApp chat and press Ctrl+V (Mac: ⌘V)."));
    } catch {
      setCopied(null);
      setNote(null);
      setError(t("Browser ini tidak bisa menyalin foto. Pakai Unduh semua, lalu seret fotonya ke chat.", "This browser can't copy photos. Use Download all, then drag them into the chat."));
    }
  }

  async function share(list: KosPhoto[]) {
    setError(null);
    setNote(null);
    try {
      const ready = await Promise.all(list.map(get));
      if (!navigator.canShare?.({ files: ready })) {
        ready.forEach(save);
        return setNote(t("Foto tersimpan di HP. Lampirkan dari galeri di chat WhatsApp-nya.", "Saved on your phone. Attach it from the gallery in the WhatsApp chat."));
      }
      await navigator.share({ files: ready });
    } catch (e) {
      const why = e instanceof DOMException ? e.name : "";
      if (why === "NotAllowedError") setNote(t("Foto siap. Ketuk sekali lagi untuk membagikan.", "The photo is ready. Tap once more to share."));
      else if (why !== "AbortError") failed();
    }
  }
  const all = () => (phone ? share(photos) : Promise.all(photos.map(get)).then((l) => l.forEach(save)).catch(failed));
  const small = "key key-small inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ";

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <p className="text-sm text-stone-700">
        {phone
          ? t("WhatsApp tidak menerima foto dan teks sekaligus. Kirim teksnya dulu, lalu ketuk Bagikan di fotonya.", "WhatsApp doesn't take a photo and text together. Send the text first, then tap Share on the photo.")
          : t("WhatsApp tidak menerima foto dan teks sekaligus. Kirim teksnya dulu, lalu tekan Salin foto dan tempel di chat (Ctrl+V).", "WhatsApp doesn't take a photo and text together. Send the text first, then press Copy photo and paste it in the chat (Ctrl+V).")}
      </p>
      <ul className="grid grid-cols-2 gap-3 min-[26rem]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5">
        {photos.map((p, i) => {
          const on = copied === p.name;
          return (
            <li key={p.name} className="space-y-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
              <img src={p.url} alt={t(`Foto kos ${i + 1}`, `Kos photo ${i + 1}`)} loading="lazy" className={"aspect-square w-full rounded-xl object-cover ring-2 " + (on ? "ring-emerald-600" : "ring-transparent")} />
              <div className="flex gap-1.5">
                <button type="button" onClick={() => (phone ? share([p]) : copy(p))} className={small + "min-w-0 flex-1 px-2 " + (on ? "key-teal key-down" : "key-plain")}>
                  {on ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : phone ? <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {on ? t("Tersalin", "Copied") : phone ? t("Bagikan", "Share") : t("Salin foto", "Copy photo")}
                </button>
                <button type="button" disabled={busy} aria-label={t(`Hapus foto ${i + 1}`, `Delete photo ${i + 1}`)} title={t("Hapus", "Delete")} className={small + "key-plain key-danger w-11 shrink-0"}
                  onClick={() => ask({ title: t("Hapus foto ini?", "Delete this photo?"), body: t("Tidak bisa dibatalkan.", "This can't be undone."), yes: t("Ya, hapus", "Yes, delete"), run: () => start(async () => setError(await deleteKosPhoto(p.name))) })}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
        {photos.length < PHOTO_MAX && (
          <li>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="key key-plain key-small flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl p-2 text-center text-sm font-semibold leading-tight">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />{busy ? t("Menyimpan…", "Saving…") : t("Tambah foto", "Add photos")}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" multiple accept="image/*" className="sr-only" tabIndex={-1} aria-label={t("Pilih foto", "Choose photos")} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) add(f); }} />
      {note && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{note}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 basis-48 text-xs text-stone-600">{photos.length ? t("Foto langsung tersimpan saat ditambahkan.", "Photos save as soon as you add them.") : t("Tambahkan foto kamar, kamar mandi, dan tampak depan. Langsung tersimpan, jadi cukup sekali unggah.", "Add photos of a room, the bathroom and the front. They save at once, so you upload them only once.")}</p>
        {photos.length > 1 && (
          <button type="button" onClick={all} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
            {phone ? <Share2 className="h-4 w-4" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}{phone ? t(`Bagikan semua (${photos.length})`, `Share all (${photos.length})`) : t("Unduh semua", "Download all")}
          </button>
        )}
      </div>
      {popup}
    </div>
  );
}
