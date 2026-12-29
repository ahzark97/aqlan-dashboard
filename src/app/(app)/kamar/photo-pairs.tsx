"use client";

import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { Camera, Columns2, LoaderCircle, Plus, X } from "lucide-react";
import { inputClass } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { cleanSpot, SPOT_MAX, spotName, type Moment, type RoomPhoto } from "@/lib/room-photos";
import { shrinkImage } from "@/lib/shrink-image";
import { deleteRoomPhoto, saveRoomPhoto } from "./photo-actions";

// One line per spot: its name, then the photo from when the tenant came and
// the one from when they left. Tap an empty square to take it, a full one to
// see it large; with both there, slide between them.
export function PhotoPairs({ tenancyId, spots: given, photos }: { tenancyId: string; spots: string[]; photos: RoomPhoto[] }) {
  const t = useT(), lang = useLang();
  const [own, setOwn] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [, start] = useTransition();
  const spots = [...given, ...own.filter((o) => !given.some((g) => g.toLowerCase() === o.toLowerCase()))];
  const at = (m: Moment, spot: string) => photos.find((p) => p.moment === m && p.spot === spot);
  const names = { in: t("Masuk", "In"), out: t("Keluar", "Out") };

  const take = (moment: Moment, spot: string) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(moment + spot); setError(null);
    start(async () => {
      const form = new FormData();
      form.set("photo", await shrinkImage(file));
      const r = await saveRoomPhoto(tenancyId, moment, spot, form).catch(() => ({ error: t("Belum terkirim. Periksa internet, lalu coba lagi.", "Not sent. Check your internet and try again.") }));
      setError(r.error); setBusy(null);
    });
  };
  const add = (form: FormData) => { const s = cleanSpot(form.get("spot")); if (s) setOwn([...own, s]); setAdding(false); };

  return (
    <div className="px-4 py-3 sm:px-5">
      <div aria-hidden="true" className="flex items-center gap-2 pb-1 text-xs font-semibold text-stone-500 sm:gap-3">
        <span className="flex-1">{t("Ketuk kotak untuk memfoto", "Tap a square to take a photo")}</span>
        {(["in", "out"] as const).map((m) => <span key={m} className="w-20 text-center sm:w-28">{names[m]}</span>)}
      </div>
      <ul className="divide-y divide-stone-100">
        {spots.map((spot) => {
          const both = at("in", spot)?.url && at("out", spot)?.url;
          return (
            <li key={spot} className="flex items-center gap-2 py-2 sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight text-stone-900 sm:text-base">{spotName(spot, lang)}</p>
                {both && (
                  <button type="button" onClick={() => setOpen(spot)} className="key key-teal key-small mt-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold">
                    <Columns2 className="h-4 w-4" aria-hidden="true" />{t("Bandingkan", "Compare")}
                  </button>
                )}
              </div>
              {(["in", "out"] as const).map((m) => {
                const p = at(m, spot), wait = busy === m + spot;
                const box = "relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl sm:h-24 sm:w-28 ";
                return p ? (
                  <button key={m} type="button" onClick={() => setOpen(spot)} aria-label={t(`Lihat foto ${names[m].toLowerCase()}: ${spot}`, `See the ${names[m].toLowerCase()} photo: ${spotName(spot, lang)}`)} className={box + "bg-stone-100 ring-1 ring-stone-200 hover:ring-2 hover:ring-brand motion-safe:animate-[pop-in_220ms_ease-out]"}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a private photo behind a short-lived link */}
                    {p.url && <img src={p.url} alt="" loading="lazy" decoding="async" className={"h-full w-full object-cover " + (wait ? "opacity-40" : "")} />}
                    {wait && <LoaderCircle className="absolute h-6 w-6 animate-spin text-brand" aria-hidden="true" />}
                  </button>
                ) : (
                  <label key={m} className={box + "cursor-pointer border-2 border-dashed border-stone-300 bg-stone-50 text-stone-500 hover:border-brand hover:text-emerald-800 has-focus-visible:border-gold-500 " + (wait ? "border-brand" : "")}>
                    {wait ? <LoaderCircle className="h-6 w-6 animate-spin text-brand" aria-hidden="true" /> : <Camera className="h-6 w-6" aria-hidden="true" />}
                    <span className="sr-only">{t(`Foto ${names[m].toLowerCase()}: ${spot}`, `${names[m]} photo: ${spotName(spot, lang)}`)}</span>
                    <input type="file" accept="image/*" className="sr-only" disabled={busy !== null} onChange={take(m, spot)} />
                  </label>
                );
              })}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="pt-1 text-sm text-red-700">{error}</p>}
      {adding ? (
        <form action={add} className="flex gap-2 pt-2">
          <input name="spot" autoFocus required maxLength={SPOT_MAX} aria-label={t("Nama tempat", "Name of the spot")} placeholder={t("mis. Balkon", "e.g. Balcony")} className={inputClass} />
          <button type="submit" className="key key-teal key-small min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold">{t("Tambah", "Add")}</button>
        </form>
      ) : spots.length < 12 && (
        <button type="button" onClick={() => setAdding(true)} className="key key-plain key-small mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold">
          <Plus className="h-4 w-4" aria-hidden="true" />{t("Tempat lain", "Another spot")}
        </button>
      )}
      {open && <Viewer key={open} spot={open} a={at("in", open)} b={at("out", open)} names={names} busy={busy} take={take} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Viewer({ spot, a, b, names, busy, take, onClose }: { spot: string; a?: RoomPhoto; b?: RoomPhoto; names: Record<Moment, string>; busy: string | null; take: (m: Moment, spot: string) => (e: ChangeEvent<HTMLInputElement>) => void; onClose: () => void }) {
  const t = useT(), lang = useLang();
  const box = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(50);
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  useEffect(() => { box.current?.showModal(); }, []);
  const gone = !a && !b;
  useEffect(() => { if (gone) onClose(); }, [gone, onClose]);
  if (gone) return null;
  const pair = a?.url && b?.url, shown = [a, b].filter((p): p is RoomPhoto => Boolean(p));
  return (
    <dialog ref={box} aria-label={spotName(spot, lang)} onClose={(e) => { if (e.target === box.current) onClose(); }} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-3xl bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/70 motion-safe:animate-[pop-in_160ms_ease-out]">
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate font-display text-lg font-bold">{spotName(spot, lang)}</p>
          <button type="button" onClick={() => box.current?.close()} aria-label={t("Tutup", "Close")} className="key key-plain key-small grid h-11 w-11 shrink-0 place-items-center rounded-lg"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <div className="relative aspect-[4/3] max-h-[60dvh] w-full overflow-hidden rounded-2xl bg-stone-100">
          {/* eslint-disable-next-line @next/next/no-img-element -- private photos behind short-lived links */}
          {(pair ? b : shown[0])?.url && <img src={(pair ? b! : shown[0]).url!} alt={pair ? names.out : names[shown[0].moment]} className="absolute inset-0 h-full w-full object-contain" />}
          {pair && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
              <img src={a.url!} alt={names.in} className="absolute inset-0 h-full w-full bg-stone-100 object-contain" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-gold-500 shadow" style={{ left: `${at}%` }} />
              <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={t("Geser untuk membandingkan", "Slide to compare")} className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
            </>
          )}
        </div>
        {pair && (
          <div aria-hidden="true" className="flex justify-between text-sm font-semibold">
            <span className={at < 15 ? "opacity-40" : ""}>← {names.in}</span>
            <span className="font-normal text-stone-500">{t("Geser fotonya", "Slide the photo")}</span>
            <span className={at > 85 ? "opacity-40" : ""}>{names.out} →</span>
          </div>
        )}
        <ul className="grid gap-2 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 py-1.5 pl-3 pr-1.5 text-sm">
              <span className="font-semibold">{names[p.moment]} <span className="font-normal text-stone-600">{p.on}</span></span>
              {p.mayChange ? (
                <span className="flex gap-1.5">
                  <label className={"key key-plain key-small inline-flex min-h-11 cursor-pointer items-center rounded-lg px-3 font-semibold " + (busy ? "opacity-60" : "")}>
                    {busy === p.moment + spot ? t("Mengirim…", "Sending…") : t("Foto ulang", "Retake")}
                    <input type="file" accept="image/*" className="sr-only" disabled={busy !== null} onChange={take(p.moment, spot)} />
                  </label>
                  <button type="button" onClick={() => ask({ title: t("Hapus foto ini?", "Delete this photo?"), body: t("Tidak bisa dikembalikan.", "This can't be undone."), yes: t("Ya, hapus", "Yes, delete"), run: async () => setError((await deleteRoomPhoto(p.id)).error) })}
                    className="key key-plain key-danger key-small min-h-11 rounded-lg px-3 font-semibold">{t("Hapus", "Delete")}</button>
                </span>
              ) : <span className="px-2 text-xs text-stone-600">{t("Terkunci setelah sehari", "Locked after a day")}</span>}
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      {popup}
    </dialog>
  );
}
