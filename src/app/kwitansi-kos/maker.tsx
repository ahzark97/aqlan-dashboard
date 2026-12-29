"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, Share2 } from "lucide-react";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { Select } from "@/components/select";
import { TakeAlong } from "@/components/take-along";
import { receiptMessage, receiptNo, type Receipt } from "@/lib/receipt";
import { pictureOf, printCss, saveFile, useLetters } from "@/lib/sheet-picture";
import { keepDraft } from "@/lib/start-draft";
import { ReceiptSheet } from "./receipt-sheet";

const METHODS = ["Transfer", "Tunai", "QRIS", "E-wallet"];
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const month = () => new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date());

// Fill in, then print, save or share. Nothing typed here leaves the browser.
// join: where a visitor makes an account; left out inside the app.
export function ReceiptMaker({ join, kos = "", by = "" }: { join?: string; kos?: string; by?: string }) {
  const t = useT();
  const { font, measure } = useLetters();
  const [v, setV] = useState({ kos, by, from: "", room: "", amount: 0, what: `Sewa ${month()}`, date: today(), method: "Transfer" });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch };
    setV(next); setNote(null);
    if (join) keepDraft({ kos: next.kos.trim() || undefined, owner: next.by.trim() || undefined, rent: next.amount || undefined });
  };
  const r: Receipt = { no: receiptNo(v.date, v.room), kos: v.kos.trim(), from: v.from.trim(), amount: v.amount, what: [v.what.trim(), v.room.trim() && `kamar ${v.room.trim()}`].filter(Boolean).join(", "), date: v.date, method: v.method, by: v.by.trim() };
  const ready = font !== null && v.from.trim().length > 1 && v.amount > 0;
  const name = `kwitansi-${r.no}.png`;

  async function picture(how: "save" | "share") {
    setBusy(true); setNote(null);
    try {
      const png = await pictureOf(box.current!.querySelector("svg")!, font!, [2480, 1748]);
      const file = new File([png], name, { type: "image/png" });
      if (how === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: receiptMessage(r) }).catch((e: Error) => { if (e.name !== "AbortError") throw e; });
      } else {
        saveFile(png, name);
        setNote(t("Gambar kwitansi diunduh. Tinggal lampirkan di chat.", "The receipt picture is downloaded. Attach it in your chat."));
      }
    } catch { setNote(t("Gambarnya belum jadi. Coba lagi, atau pakai Cetak.", "The picture wasn't made. Try again, or use Print.")); }
    setBusy(false);
  }

  const text = (id: keyof typeof v, label: string, hint: string, max: number) => (
    <Field label={label} htmlFor={`kw-${id}`}><input id={`kw-${id}`} value={String(v[id])} maxLength={max} placeholder={hint} autoComplete="off" onChange={(e) => set({ [id]: e.target.value })} className={inputClass} /></Field>
  );
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200 sm:grid-cols-3">
        {text("from", t("Terima dari", "Received from"), "Rina Sari", 60)}
        {text("room", t("Kamar", "Room"), "2-1", 12)}
        <Field label={t("Jumlah", "Amount")} htmlFor="kw-amount"><input id="kw-amount" inputMode="numeric" autoComplete="off" value={v.amount ? v.amount.toLocaleString("id-ID") : ""} placeholder="1.500.000" onChange={(e) => set({ amount: Math.min(999_999_999, Number(e.target.value.replace(/\D/g, "")) || 0) })} className={inputClass} /></Field>
        {text("what", t("Untuk", "For"), "Sewa Januari 2027", 80)}
        <Field label={t("Tanggal bayar", "Paid on")} htmlFor="kw-date"><input id="kw-date" type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} /></Field>
        <Field label={t("Cara bayar", "Paid by")} htmlFor="kw-method"><Select className={inputClass} id="kw-method" value={v.method} onChange={(e) => set({ method: e.target.value })}>{METHODS.map((m) => <option key={m} value={m}>{m === "Tunai" ? t("Tunai", "Cash") : m}</option>)}</Select></Field>
        {text("kos", t("Nama kos", "Kos name"), "Kos Melati", 50)}
        {text("by", t("Nama Anda", "Your name"), "Ratna Dewi", 50)}
        <p className="col-span-2 self-end text-xs text-stone-600 sm:col-span-1">{t("Isian ini tidak dikirim ke mana-mana.", "What you type isn't sent anywhere.")}</p>
      </div>
      <div ref={box} className="mx-auto max-w-2xl overflow-hidden rounded-lg shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)] ring-1 ring-black/10">
        {font ? <ReceiptSheet r={r} credit={Boolean(join)} measure={measure} font={font} className="block h-auto w-full" /> : <div className="aspect-[210/148] w-full animate-pulse bg-stone-200" />}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" disabled={!ready || busy} onClick={() => picture("share")} className="key key-green inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold disabled:opacity-50"><Share2 className="h-5 w-5" aria-hidden="true" />{busy ? t("Menyiapkan…", "Preparing…") : t("Bagikan", "Share")}</button>
        <button type="button" disabled={!ready} onClick={() => window.print()} className="key key-teal inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold disabled:opacity-50"><Printer className="h-5 w-5" aria-hidden="true" />{t("Cetak atau PDF", "Print or PDF")}</button>
        <button type="button" disabled={!ready || busy} onClick={() => picture("save")} className="key key-plain inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold disabled:opacity-50"><Download className="h-5 w-5" aria-hidden="true" />{t("Gambar", "Picture")}</button>
      </div>
      <p role="status" className="text-center text-sm text-stone-600">{note ?? (ready ? t("Tanda tangani di atas nama Anda setelah dicetak.", "Sign above your name once it's printed.") : t("Isi nama dan jumlahnya dulu.", "Fill in the name and the amount first."))}</p>
      {join && (
        <TakeAlong href={join} action={t("Kwitansi otomatis", "Automatic receipts")}>
          {t("Di Kozin, kwitansi jadi sendiri begitu Anda menandai lunas: lengkap dengan logo dan tanda tangan Anda, lalu dikirim ke WhatsApp. Gratis sampai 10 kamar.", "In Kozin a receipt makes itself when you mark a bill paid: with your logo and signature, ready for WhatsApp. Free for up to 10 rooms.")}
        </TakeAlong>
      )}
      {font && createPortal(<div className="poster-print"><style>{printCss("A5 landscape", "210mm", "147.5mm")}</style><ReceiptSheet r={r} credit={Boolean(join)} measure={measure} font={font} className="page" /></div>, document.body)}
    </div>
  );
}
