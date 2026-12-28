"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Stamp } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { SendFile } from "@/components/send-file";
import { buttonQuiet } from "@/components/ledger";
import { saveStamped } from "./contract-actions";

// Under a signed contract, folded away: how to put e-meterai on it, and the
// place to keep the result. Both addresses are named by Peruri itself.
const SHOP = "https://e-meterai.co.id/";
const CHECK = "https://verification.peruri.co.id/";

export function StampedPdf({ id, plain, stampedOn, required, canUpload }: { id: string; required: boolean; plain: string; stampedOn: string | null; canUpload: boolean }) {
  const t = useT();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  const link = "font-semibold text-emerald-800 underline underline-offset-4";

  function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("pdf", file);
    start(async () => setError((await saveStamped(id, form).catch(() => ({ error: t("Tidak terhubung. Coba lagi.", "No connection. Try again.") }))).error));
  }
  const picker = (label: string, className: string) => (
    <label className={className + " cursor-pointer focus-within:ring-2 focus-within:ring-brand" + (busy ? " pointer-events-none opacity-60" : "")}>
      {busy ? t("Mengunggah…", "Uploading…") : label}
      <input type="file" accept="application/pdf" className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );

  const missing = required && !stampedOn;
  return (
    <details className={"group/stamp rounded-xl ring-1 " + (missing ? "bg-gold-50 ring-gold-200" : "ring-stone-200")}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold text-stone-700">
        <Stamp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
        <span className="flex-1">{stampedOn ? t(`Versi bermeterai diunggah ${stampedOn}`, `Version with e-meterai uploaded ${stampedOn}`) : missing ? t("E-meterai wajib, belum diunggah", "E-meterai required, not uploaded yet") : t("Mau pakai e-meterai?", "Want e-meterai on it?")}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-400 transition-transform group-open/stamp:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t border-stone-200 p-3 text-sm text-stone-700">
        {stampedOn ? (
          <>
            <p>{t("Anda dan penghuni sekarang mengunduh versi ini. Penghuni memakai tautan yang sama, berlaku 30 hari sejak diunggah.", "You and the tenant now download this version. The tenant uses the same link, for 30 days after the upload.")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <SendFile href={plain} label={t("Versi tanpa meterai", "Version without the stamp")} className={buttonQuiet} />
              {canUpload && picker(t("Ganti PDF", "Replace the PDF"), buttonQuiet)}
              {canUpload && (
                <button type="button" disabled={busy} onClick={() => ask({ title: t("Hapus versi bermeterai?", "Remove the stamped version?"), body: t("Anda dan penghuni kembali mengunduh versi tanpa meterai.", "You and the tenant go back to the version without the stamp."), yes: t("Ya, hapus", "Yes, remove"), run: () => start(async () => setError((await saveStamped(id, null)).error)) })} className="key key-plain key-danger key-small min-h-11 rounded-lg px-3 text-sm font-semibold">{t("Hapus", "Remove")}</button>
              )}
              {popup}
            </div>
          </>
        ) : (
          <>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>{t("Unduh Kontrak PDF di atas. Jangan diubah lagi setelah itu.", "Download the contract PDF above. Don't change it after that.")}</li>
              <li>
                {t("Beli dan tempel e-meterai di layanan resmi, misalnya ", "Buy and add e-meterai at an official service, such as ")}
                <a href={SHOP} target="_blank" rel="noopener noreferrer" className={link}>e-meterai.co.id</a>
                {t(". Tarif umumnya Rp10.000 per dokumen, dibayar di sana.", ". The usual rate is Rp10,000 per document, paid there.")}
              </li>
              <li>
                {t("Cek keasliannya di ", "Check that it is genuine at ")}
                <a href={CHECK} target="_blank" rel="noopener noreferrer" className={link}>verification.peruri.co.id</a>
                {t(", lalu unggah hasilnya di sini.", ", then upload the result here.")}
              </li>
            </ol>
            {canUpload && picker(t("Unggah PDF bermeterai", "Upload the PDF with e-meterai"), "key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold")}
            <p className="text-xs text-stone-600">{t("PDF, paling besar 3 MB. Pastikan ini kontrak penghuni yang benar: Kozin tidak memeriksa isi atau meterainya.", "PDF, at most 3 MB. Make sure it is the right tenant's contract: Kozin doesn't check its contents or the stamp.")}</p>
          </>
        )}
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>
    </details>
  );
}
