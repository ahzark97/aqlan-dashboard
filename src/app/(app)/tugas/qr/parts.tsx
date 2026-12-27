"use client";

import { useState, useTransition } from "react";
import { Printer } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { newReportLink } from "../actions";

export function PrintButton() {
  const t = useT();
  return (
    <button type="button" onClick={() => window.print()} className="key key-teal key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold">
      <Printer className="h-4 w-4" aria-hidden="true" />
      {t("Cetak semua", "Print all")}
    </button>
  );
}

// A new code, when the old one got around. Asks first: printed cards stop working.
export function NewQr({ roomId, code, has, link }: { roomId: string; code: string; has: boolean; link: string | null }) {
  const t = useT();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const make = () => start(async () => { setError(await newReportLink(roomId)); setSure(false); });
  const quiet = "min-h-11 rounded-lg px-2 text-xs font-semibold text-stone-600 hover:underline";
  return (
    <div className="mt-1 print:hidden">
      {!has ? (
        <button type="button" disabled={busy} onClick={make} className={quiet}>{t("Buat QR", "Make a QR")}</button>
      ) : sure ? (
        <button type="button" disabled={busy} onClick={make} className={quiet + " text-red-700"}>{t("Ya, QR lama mati", "Yes, stop the old QR")}</button>
      ) : (
        <>
          <button type="button" onClick={() => navigator.clipboard.writeText(link!).then(() => setCopied(true), () => setError(t("Tidak bisa menyalin.", "Couldn't copy.")))} aria-label={t(`Salin tautan kamar ${code}`, `Copy the link of room ${code}`)} className={quiet}>{copied ? t("Tersalin", "Copied") : t("Salin tautan", "Copy link")}</button>
          <button type="button" onClick={() => setSure(true)} aria-label={t(`Ganti QR kamar ${code}`, `New QR for room ${code}`)} className={quiet}>{t("Ganti QR", "New QR")}</button>
        </>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
