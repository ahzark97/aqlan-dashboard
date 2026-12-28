"use client";

import { useRef, useState, useTransition } from "react";
import { Check, ImagePlus, Trash2 } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { shrinkImage } from "@/lib/shrink-image";
import { PHOTO_MAX } from "@/lib/wa-library";
import { addKosPhoto, deleteKosPhoto } from "./photo-actions";
import type { KosPhoto } from "./load-photos";

// Photos of the kos. Tap one to send it along; they save as soon as they are added.
export function Photos({ photos, picked, onPick }: { photos: KosPhoto[]; picked: string[]; onPick: (names: string[]) => void }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const add = (files: File[]) => start(async () => {
    setError(null);
    for (const file of files) {
      const form = new FormData();
      form.set("photo", await shrinkImage(file));
      const problem = await addKosPhoto(form);
      if (problem) return setError(problem);
    }
  });
  return (
    <div className="space-y-2 p-3">
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
        {photos.map((p, i) => {
          const on = picked.includes(p.name);
          return (
            <li key={p.name} className="relative">
              <button type="button" aria-pressed={on} aria-label={t(`Foto ${i + 1}`, `Photo ${i + 1}`)} onClick={() => onPick(on ? picked.filter((n) => n !== p.name) : [...picked, p.name])}
                className={"block aspect-square w-full overflow-hidden rounded-xl ring-2 " + (on ? "ring-emerald-600" : "ring-transparent")}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
                <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
              {on && <span aria-hidden="true" className="pointer-events-none absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-brand text-cream"><Check className="h-4 w-4" /></span>}
            </li>
          );
        })}
        {photos.length < PHOTO_MAX && (
          <li>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="key key-plain key-small flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl p-1 text-center text-xs font-semibold leading-tight">
              <ImagePlus className="h-5 w-5" aria-hidden="true" />{busy ? t("Menyimpan…", "Saving…") : t("Tambah foto", "Add photos")}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" multiple accept="image/*" className="sr-only" tabIndex={-1} aria-label={t("Pilih foto", "Choose photos")} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) add(f); }} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-xs text-stone-600">{photos.length ? t("Ketuk foto yang mau ikut dikirim. Foto langsung tersimpan saat ditambahkan.", "Tap the photos to send along. Photos save as soon as you add them.") : t("Tambahkan foto kamar, kamar mandi, dan tampak depan. Langsung tersimpan, jadi cukup sekali unggah.", "Add photos of a room, the bathroom and the front. They save at once, so you upload them only once.")}</p>
        {picked.length > 0 && (
          <button type="button" disabled={busy} className="key key-plain key-danger key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold"
            onClick={() => ask({ title: t(`Hapus ${picked.length} foto?`, `Delete ${picked.length} photo${picked.length === 1 ? "" : "s"}?`), body: t("Tidak bisa dibatalkan.", "This can't be undone."), yes: t("Ya, hapus", "Yes, delete"), run: () => start(async () => {
              for (const n of picked) { const problem = await deleteKosPhoto(n); if (problem) return setError(problem); }
              onPick([]);
            }) })}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />{t(`Hapus ${picked.length}`, `Delete ${picked.length}`)}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {popup}
    </div>
  );
}
