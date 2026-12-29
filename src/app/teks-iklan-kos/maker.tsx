"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { Select } from "@/components/select";
import { TakeAlong } from "@/components/take-along";
import { adTexts, HAS, WHO, type Ad } from "@/lib/ad-text";
import { keepDraft } from "@/lib/start-draft";
import { waChat } from "@/lib/wa-link";

const BLANK: Ad = { kos: "", place: "", near: "", who: "Putri", price: 0, deposit: 0, empty: 1, has: ["Kasur", "Lemari", "WiFi"], more: "", phone: "" };

// Fill in once, five adverts follow. Nothing typed here leaves the browser.
export function AdMaker({ join, start }: { join?: string; start?: Partial<Ad> }) {
  const t = useT();
  const [a, setA] = useState<Ad>({ ...BLANK, ...start });
  const [at, setAt] = useState("situs");
  const set = (patch: Partial<Ad>) => {
    const next = { ...a, ...patch };
    setA(next);
    if (join) keepDraft({ kos: next.kos.trim() || undefined, rent: next.price || undefined, deposit: next.deposit || undefined });
  };
  const text = (id: "kos" | "place" | "near" | "more" | "phone", label: string, hint: string, max: number) => (
    <Field label={label} htmlFor={`ad-${id}`}><input id={`ad-${id}`} value={a[id]} maxLength={max} placeholder={hint} autoComplete="off" onChange={(e) => set({ [id]: e.target.value })} className={inputClass} /></Field>
  );
  const num = (id: "price" | "deposit" | "empty", label: string, hint: string, max: number) => (
    <Field label={label} htmlFor={`ad-${id}`}><input id={`ad-${id}`} inputMode="numeric" autoComplete="off" value={a[id] ? a[id].toLocaleString("id-ID") : ""} placeholder={hint} onChange={(e) => set({ [id]: Math.min(max, Number(e.target.value.replace(/\D/g, "")) || 0) })} className={inputClass} /></Field>
  );
  const all = adTexts(a), shown = all.find((x) => x.id === at) ?? all[0];
  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid grid-cols-2 gap-3">
            {text("kos", t("Nama kos", "Kos name"), "Kos Melati", 50)}
            <Field label={t("Untuk siapa", "For whom")} htmlFor="ad-who"><Select className={inputClass} id="ad-who" value={a.who} onChange={(e) => set({ who: e.target.value })}>{WHO.map((w) => <option key={w.id} value={w.id}>{t(w.id, w.en)}</option>)}</Select></Field>
            {text("place", t("Lokasi", "Location"), "Tebet, Jakarta Selatan", 60)}
            {text("near", t("Dekat dengan", "Close to"), "Stasiun Tebet", 60)}
            {num("price", t("Sewa per bulan", "Rent per month"), "1.500.000", 999_999_999)}
            {num("deposit", t("Deposit (opsional)", "Deposit (optional)"), "500.000", 99_999_999)}
            {num("empty", t("Kamar kosong", "Empty rooms"), "2", 200)}
            {text("phone", "WhatsApp", "0812 3456 7890", 20)}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-stone-800">{t("Fasilitas", "Facilities")}</legend>
            <div className="flex flex-wrap gap-2">
              {HAS.map((h) => {
                const on = a.has.includes(h.id);
                return <button key={h.id} type="button" aria-pressed={on} onClick={() => set({ has: on ? a.has.filter((x) => x !== h.id) : HAS.map((x) => x.id).filter((x) => x === h.id || a.has.includes(x)) })} className={"key key-small min-h-11 rounded-full px-4 text-sm font-semibold " + (on ? "key-teal key-down" : "key-plain")}>{t(h.id, h.en)}</button>;
              })}
            </div>
          </fieldset>
          {text("more", t("Catatan (opsional)", "Note (optional)"), t("Listrik token, bebas jam malam", "Listrik token, bebas jam malam"), 120)}
        </div>
        <div className="space-y-3 lg:sticky lg:top-24">
          <div role="group" aria-label={t("Dipasang di mana", "Where it goes")} className="grid grid-cols-2 gap-2">
            {all.map((x) => <button key={x.id} type="button" aria-pressed={x.id === at} onClick={() => setAt(x.id)} className={"key key-small min-h-11 rounded-xl px-3 text-sm font-semibold last:odd:col-span-2 " + (x.id === at ? "key-teal key-down" : "key-plain")}>{t(...x.where)}</button>)}
          </div>
          <p lang="id" aria-live="polite" className="min-h-64 whitespace-pre-line rounded-2xl bg-white p-4 text-[0.9375rem] leading-relaxed text-stone-900 ring-1 ring-stone-200 [overflow-wrap:anywhere]">{shown.text}</p>
          {shown.left && shown.left.length > 0 && <p role="status" className="rounded-xl bg-gold-50 px-3 py-2.5 text-sm text-gold-700 ring-1 ring-gold-200">{t(`X hanya memuat 280 karakter. Tidak ikut: ${shown.left.join(", ")}.`, `X only takes 280 characters. Left out: ${shown.left.join(", ")}.`)}</p>}
          <div className="flex flex-wrap gap-2">
            <CopyButton text={shown.text} label={t("Salin teks", "Copy the text")} className="key key-teal inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold" />
            <a href={waChat(null, shown.text)} target="_blank" rel="noopener noreferrer" className="key key-green inline-flex min-h-12 items-center rounded-xl px-5 font-semibold">{t("Kirim di WhatsApp", "Send on WhatsApp")}</a>
          </div>
          <p className="text-xs text-stone-600">{t("Isian ini tidak dikirim ke mana-mana.", "What you type isn't sent anywhere.")}</p>
        </div>
      </div>
      {join && (
        <TakeAlong href={join} action={t("Balas calon lebih cepat", "Reply faster")}>
          {t("Setelah iklannya tayang, banyak yang bertanya hal yang sama. Di Kozin ada 30+ balasan siap kirim yang sudah terisi harga dan kamar kosong Anda. Gratis sampai 10 kamar.", "Once the advert is up, many people ask the same things. Kozin has 30+ ready replies with your prices and empty rooms filled in. Free for up to 10 rooms.")}
        </TakeAlong>
      )}
    </div>
  );
}
