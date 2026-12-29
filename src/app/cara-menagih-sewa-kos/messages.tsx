"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { TakeAlong } from "@/components/take-along";
import { keepDraft } from "@/lib/start-draft";
import { waChat } from "@/lib/wa-link";

type V = { nama: string; kamar: string; sewa: string; tanggal: string; rekening: string };
// In Indonesian: they go to tenants.
const MESSAGES: { when: [string, string]; text: (v: V) => string }[] = [
  { when: ["3 hari sebelum jatuh tempo", "3 days before it's due"], text: (v) => `Halo Kak ${v.nama}, mengingatkan sewa kamar ${v.kamar} bulan ini ${v.sewa}, jatuh tempo tanggal ${v.tanggal}. Bisa transfer ke rekening ${v.rekening} ya. Terima kasih 🙏` },
  { when: ["Hari jatuh tempo", "On the due date"], text: (v) => `Halo Kak ${v.nama}, hari ini jatuh tempo sewa kamar ${v.kamar}, ${v.sewa}. Kalau sudah transfer, boleh kirim buktinya ke sini ya. Terima kasih 🙏` },
  { when: ["Telat 3 hari", "3 days late"], text: (v) => `Halo Kak ${v.nama}, sewa kamar ${v.kamar} ${v.sewa} belum kami terima, sudah lewat 3 hari. Apakah ada kendala? Kabari kapan bisa dibayar ya, supaya bisa kami catat.` },
  { when: ["Telat lebih dari seminggu", "More than a week late"], text: (v) => `Halo Kak ${v.nama}, sewa kamar ${v.kamar} sudah lewat 8 hari. Sesuai perjanjian, ada denda keterlambatan. Mohon dilunasi paling lambat hari Jumat, atau hubungi saya hari ini untuk membicarakan cicilannya.` },
];
const SAMPLE: V = { nama: "Rina", kamar: "2-1", sewa: "Rp1.500.000", tanggal: "5", rekening: "BCA 1234567890 a.n. Dewi Contoh" };

// Type a tenant once and all four messages are ready. Stays in the browser.
export function CollectMessages({ join }: { join?: string }) {
  const t = useT();
  const [v, setV] = useState({ nama: "", kamar: "", sewa: "", tanggal: "", rekening: "" });
  const amount = Number(v.sewa.replace(/\D/g, "")) || 0;
  const now: V = { nama: v.nama.trim() || SAMPLE.nama, kamar: v.kamar.trim() || SAMPLE.kamar, sewa: amount ? `Rp${amount.toLocaleString("id-ID")}` : SAMPLE.sewa, tanggal: v.tanggal || SAMPLE.tanggal, rekening: v.rekening.trim() || SAMPLE.rekening };
  const set = (k: keyof typeof v, max: number) => (e: { target: { value: string } }) => {
    setV({ ...v, [k]: e.target.value.slice(0, max) });
    if (join && k === "sewa") keepDraft({ rent: Number(e.target.value.replace(/\D/g, "")) || undefined });
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200 sm:grid-cols-4">
        <Field label={t("Nama penghuni", "Tenant's name")} htmlFor="cm-nama"><input id="cm-nama" value={v.nama} placeholder={SAMPLE.nama} autoComplete="off" onChange={set("nama", 40)} className={inputClass} /></Field>
        <Field label={t("Kamar", "Room")} htmlFor="cm-kamar"><input id="cm-kamar" value={v.kamar} placeholder={SAMPLE.kamar} autoComplete="off" onChange={set("kamar", 12)} className={inputClass} /></Field>
        <Field label={t("Sewa", "Rent")} htmlFor="cm-sewa"><input id="cm-sewa" inputMode="numeric" value={amount ? amount.toLocaleString("id-ID") : ""} placeholder="1.500.000" autoComplete="off" onChange={set("sewa", 14)} className={inputClass} /></Field>
        <Field label={t("Tanggal", "Day")} htmlFor="cm-tgl"><input id="cm-tgl" inputMode="numeric" value={v.tanggal} placeholder="5" autoComplete="off" onChange={(e) => setV({ ...v, tanggal: e.target.value.replace(/\D/g, "").slice(0, 2) })} className={inputClass} /></Field>
        <div className="col-span-2 sm:col-span-4"><Field label={t("Rekening", "Bank account")} htmlFor="cm-rek"><input id="cm-rek" value={v.rekening} placeholder={SAMPLE.rekening} autoComplete="off" onChange={set("rekening", 80)} className={inputClass} /></Field></div>
        <p className="col-span-2 text-xs text-stone-600 sm:col-span-4">{t("Isian ini tidak dikirim ke mana-mana.", "What you type isn't sent anywhere.")}</p>
      </div>
      <ul className="space-y-4">
        {MESSAGES.map((m) => (
          <li key={m.when[0]} className="rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
            <p className="font-semibold text-stone-900">{t(...m.when)}</p>
            <p lang="id" className="wa-bubble wa-out mt-2 text-sm leading-relaxed">{m.text(now)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={waChat(null, m.text(now))} target="_blank" rel="noopener noreferrer" className="key key-green key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{t("Kirim di WhatsApp", "Send on WhatsApp")}</a>
              <CopyButton text={m.text(now)} label={t("Salin", "Copy")} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold" />
            </div>
          </li>
        ))}
      </ul>
      {join && (
        <TakeAlong href={join} action={t("Siapkan otomatis", "Do it for me")}>
          {t("Di Kozin tidak perlu mengetik ini tiap bulan. Pesan untuk tiap penghuni sudah terisi nama, kamar, dan jumlahnya. Anda tinggal kirim.", "In Kozin you don't type this every month. The message for each tenant already has the name, room and amount. You just press send.")}
        </TakeAlong>
      )}
    </div>
  );
}
