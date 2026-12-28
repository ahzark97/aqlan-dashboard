"use client";

import { useState, useTransition } from "react";
import { Printer } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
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
  const [ask, popup] = useAsk();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const make = () => start(async () => { setError(await newReportLink(roomId)); });
  const quiet = "key key-plain key-small min-h-11 rounded-lg text-xs font-semibold px-3";
  return (
    <div className="mt-1 print:hidden">
      {!has ? (
        <button type="button" disabled={busy} onClick={make} className={quiet}>{t("Buat QR", "Make a QR")}</button>
      ) : (
        <>
          <button type="button" onClick={() => navigator.clipboard.writeText(link!).then(() => setCopied(true), () => setError(t("Tidak bisa menyalin.", "Couldn't copy.")))} aria-label={t(`Salin tautan kamar ${code}`, `Copy the link of room ${code}`)} className={quiet}>{copied ? t("Tersalin", "Copied") : t("Salin tautan", "Copy link")}</button>
          <button type="button" disabled={busy} onClick={() => ask({ title: t(`Ganti QR kamar ${code}?`, `New QR for room ${code}?`), body: t("QR yang sudah dicetak untuk kamar ini langsung tidak berlaku. Cetak dan tempel yang baru.", "The printed QR for this room stops working at once. Print and put up the new one."), yes: t("Ya, ganti", "Yes, replace"), run: make })} aria-label={t(`Ganti QR kamar ${code}`, `New QR for room ${code}`)} className={quiet}>{t("Ganti QR", "New QR")}</button>
        </>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {popup}
    </div>
  );
}
