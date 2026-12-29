"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, Download, PackageCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import type { Backup } from "@/lib/reports/backup";
import { uniqueNames, zipParts, type ZipEntry } from "@/lib/zip";

type Step = { at: "rest" } | { at: "excel" } | { at: "photos"; done: number; of: number } | { at: "ready"; name: string; size: string; missing: string[] } | { at: "failed" };

const LAST = "kozin:backup"; // when this phone or computer last made one
const same = () => () => {};
const read = () => { try { return localStorage.getItem(LAST); } catch { return null; } };

// The whole backup is packed here, on the owner's own device: Excel first, then
// the photos, a few at a time.
export function BackupButton() {
  const t = useT();
  const [step, setStep] = useState<Step>({ at: "rest" });
  const [ids, setIds] = useState(false);
  const [ask, popup] = useAsk();
  const stop = useRef<AbortController | null>(null);
  const last = useSyncExternalStore(same, read, () => null);
  const busy = step.at === "excel" || step.at === "photos";

  async function pack() {
    const ctl = (stop.current = new AbortController());
    setStep({ at: "excel" });
    try {
      const res = await fetch(`/pengaturan/backup/isi${ids ? "?ktp=1" : ""}`, { signal: ctl.signal, cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const b = (await res.json()) as Backup;
      const names = uniqueNames([`${b.name}.xlsx`, ...b.files.map((f) => f.name)]);
      const bytes = Uint8Array.from(atob(b.excel), (c) => c.charCodeAt(0));
      const got: (ZipEntry | null)[] = [{ name: names[0], data: bytes }, ...b.files.map(() => null)];
      let next = 0, done = 0;
      setStep({ at: "photos", done, of: b.files.length });
      const one = async () => {
        for (let i = next++; i < b.files.length; i = next++) {
          for (let tries = 0; tries < 2 && !got[i + 1]; tries++) {
            try {
              const r = await fetch(b.files[i].url, { signal: ctl.signal });
              if (r.ok) got[i + 1] = { name: names[i + 1], data: new Uint8Array(await r.arrayBuffer()) };
            } catch (e) { if (ctl.signal.aborted) throw e; }
          }
          setStep({ at: "photos", done: ++done, of: b.files.length });
        }
      };
      await Promise.all(Array.from({ length: 4 }, one));
      // Say plainly what isn't in it, also inside the file itself.
      const missing = names.filter((_, i) => !got[i]);
      const entries = got.filter((x): x is ZipEntry => x !== null);
      entries.push(...uniqueNames(b.texts.map((x) => x.name)).map((name, i) => ({ name, data: new TextEncoder().encode("\uFEFF" + b.texts[i].text.replace(/\r?\n/g, "\r\n")) })));
      if (missing.length) entries.push({ name: "tidak-terbaca.txt", data: new TextEncoder().encode(missing.join("\r\n")) });
      const blob = new Blob(zipParts(entries, new Date()), { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${b.name}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      try { localStorage.setItem(LAST, new Date().toISOString()); } catch {}
      if (b.unreadable) missing.push(...Array.from({ length: b.unreadable }, () => ""));
      setStep({ at: "ready", name: a.download, size: blob.size > 1e6 ? `${(blob.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(blob.size / 1e3))} KB`, missing });
    } catch {
      setStep(ctl.signal.aborted ? { at: "rest" } : { at: "failed" });
    }
  }

  const go = () => ids
    ? ask({ title: t("Sertakan foto KTP penghuni?", "Include tenants' ID photos?"), yes: t("Ya, sertakan", "Yes, include"), run: pack,
        body: t("Siapa pun yang memegang file ini bisa membukanya. Foto di file ini juga tidak ikut terhapus saat Kozin menghapus data penghuni lama. Simpan di tempat yang hanya bisa Anda buka.", "Anyone who has this file can open it. Photos in it also stay when Kozin deletes a past tenant's data. Keep it where only you can open it.") })
    : pack();

  const share = step.at === "photos" ? (step.of ? step.done / step.of : 1) : 0;
  return (
    <div className="space-y-3 border-t border-stone-100 bg-stone-50 p-4 sm:p-5">
      {busy ? (
        <div className="flex items-center gap-4" role="status">
          <Box share={share} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{step.at === "excel" ? t("Menyusun Excel…", "Making the Excel file…") : t(`Memasukkan foto ${step.done} dari ${step.of}`, `Packing photo ${step.done} of ${step.of}`)}</p>
            <p className="text-sm text-stone-600">{t("Jangan tutup halaman ini dulu.", "Keep this page open.")}</p>
          </div>
          <button type="button" onClick={() => stop.current?.abort()} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Batal", "Cancel")}</button>
        </div>
      ) : (
        <>
          {step.at === "ready" && (
            <p role="status" className={"flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ring-1 motion-safe:animate-[pop-in_220ms_ease-out] " + (step.missing.length ? "bg-gold-50 text-gold-700 ring-gold-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200")}>
              <PackageCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0"><strong className="[overflow-wrap:anywhere]">{step.name}</strong> ({step.size}) {t("sudah diunduh.", "is downloaded.")} {step.missing.length > 0 ? t(`${step.missing.length} berkas tidak terbaca dan tidak ikut. Coba lagi nanti.`, `${step.missing.length} files couldn't be read and are left out. Try again later.`) : t("Data Anda aman di tangan sendiri 🎉", "Your data is safe in your own hands 🎉")}</span>
            </p>
          )}
          {step.at === "failed" && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{t("Backup belum jadi. Periksa internet, lalu coba lagi.", "The backup wasn't made. Check your internet and try again.")}</p>}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" checked={ids} onChange={(e) => setIds(e.target.checked)} className="h-5 w-5 shrink-0 accent-emerald-700" />
            <span><span className="font-semibold">{t("Sertakan foto KTP dan buku nikah", "Include ID and marriage book photos")}</span> <span className="text-stone-600">{t("(data pribadi, simpan baik-baik)", "(personal data, keep it safe)")}</span></span>
          </label>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={go} className="key key-teal inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 font-semibold max-sm:w-full"><Download className="h-5 w-5" aria-hidden="true" />{t("Unduh backup", "Download backup")}</button>
            <Last iso={last} />
          </div>
        </>
      )}
      {popup}
    </div>
  );
}

function Last({ iso }: { iso: string | null }) {
  const t = useT();
  if (!iso) return <p className="text-sm text-stone-600">{t("Saran: sebulan sekali.", "Tip: once a month.")}</p>;
  const d = new Date(iso);
  return <p className="flex items-center gap-1.5 text-sm text-stone-600"><Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />{t(`Terakhir di perangkat ini: ${d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`, `Last on this device: ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`)}</p>;
}

// A box that fills up as the photos go in.
function Box({ share }: { share: number }) {
  return (
    <svg viewBox="0 0 48 48" className="h-14 w-14 shrink-0" aria-hidden="true">
      <defs><clipPath id="backup-box"><path d="M8 16h32v24a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z" /></clipPath></defs>
      <path d="M8 16h32v24a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z" className="fill-stone-200" />
      <g clipPath="url(#backup-box)"><rect x="8" y="16" width="32" height="27" className="fill-brand transition-transform duration-300 ease-out" style={{ transform: `translateY(${(1 - Math.max(0.06, share)) * 27}px)` }} /></g>
      <path d="M5 9h38v7H5Z" className="fill-gold-500" /><path d="M20 23h8" strokeWidth="2.5" strokeLinecap="round" className="stroke-cream" />
    </svg>
  );
}
