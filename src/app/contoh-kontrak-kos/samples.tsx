"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { TakeAlong } from "@/components/take-along";
import { DEFAULT_BODY, DEFAULT_RULES, FILL_NAMES, HOUSE_BODY, contractParts, fillContract, type FillName } from "@/lib/contract";
import { keepDraft } from "@/lib/start-draft";

// The same text a new kos in Kozin starts with (src/lib/contract.ts), with
// blanks where nothing was typed.
const BLANK = "…………";
type V = { pemilik: string; kos: string; penghuni: string; kamar: string; sewa: string; deposit: string };

function Paper({ text, copy, name }: { text: string; copy: string; name: string }) {
  return (
    <div>
      <div className="rounded-2xl bg-stone-50 p-4 text-[0.9375rem] ring-1 ring-stone-200 sm:p-6">
        {contractParts(text).map((p, i) =>
          p.head === "title" ? <p key={i} className="mb-3 text-center font-bold text-stone-900">{p.text}</p>
          : p.head === "point" ? <p key={i} className="mt-4 font-semibold text-stone-900">{p.text}</p>
          : p.text ? <p key={i} className="mt-1">{p.text}</p> : null)}
      </div>
      <CopyButton text={text} label={copy} aria-label={`${copy}: ${name}`} className="key key-teal key-small mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold" />
    </div>
  );
}

export function SampleContracts({ join }: { join?: string }) {
  const t = useT();
  const [v, setV] = useState<V>({ pemilik: "", kos: "", penghuni: "", kamar: "", sewa: "", deposit: "" });
  const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;
  const set = (k: keyof V) => (e: { target: { value: string } }) => {
    const next = { ...v, [k]: e.target.value.slice(0, 60) };
    setV(next);
    if (join) keepDraft({ owner: next.pemilik || undefined, kos: next.kos || undefined, rent: num(next.sewa) || undefined, deposit: num(next.deposit) || undefined });
  };
  const money = (s: string) => (num(s) ? `Rp${num(s).toLocaleString("id-ID")}` : BLANK);
  const fill = { ...(Object.fromEntries(FILL_NAMES.map((n) => [n, BLANK])) as Record<FillName, string>), pemilik: v.pemilik.trim() || BLANK, kos: v.kos.trim() || BLANK, penghuni: v.penghuni.trim() || BLANK, kamar: v.kamar.trim() || BLANK, sewa: money(v.sewa), deposit: money(v.deposit) };
  const input = (k: keyof V, label: string, hint: string, digits = false) => (
    <Field label={label} htmlFor={`sc-${k}`}><input id={`sc-${k}`} value={digits ? (num(v[k]) ? num(v[k]).toLocaleString("id-ID") : "") : v[k]} inputMode={digits ? "numeric" : undefined} placeholder={hint} autoComplete="off" onChange={set(k)} className={inputClass} /></Field>
  );
  return (
    <>
      <section>
        <h2>{t("Isi sekali, semua contoh ikut terisi", "Fill this in once, every sample follows")}</h2>
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200 sm:grid-cols-3">
          {input("pemilik", t("Nama Anda", "Your name"), "Ratna Dewi")}
          {input("kos", t("Nama kos", "Kos name"), "Kos Melati")}
          {input("penghuni", t("Nama penghuni", "Tenant's name"), "Rina Sari")}
          {input("kamar", t("Kamar", "Room"), "2-3")}
          {input("sewa", t("Sewa", "Rent"), "1.500.000", true)}
          {input("deposit", "Deposit", "500.000", true)}
          <p className="col-span-2 text-xs text-stone-600 sm:col-span-3">{t("Opsional. Isian ini tidak dikirim ke mana-mana.", "Optional. What you type isn't sent anywhere.")}</p>
        </div>
      </section>
      <section>
        <h2>{t("Contoh kontrak kamar kos", "Contract for a kos room")}</h2>
        <Paper text={fillContract(DEFAULT_BODY, fill)} name={t("kamar kos", "kos room")} copy={t("Salin kontrak", "Copy the contract")} />
      </section>
      {join && (
        <TakeAlong href={join} action={t("Coba di Kozin", "Try it in Kozin")}>
          {t("Di Kozin kontraknya terisi dari data penghuni, dikirim lewat WhatsApp, lalu ditandatangani di HP mereka (paket Pro). Nama kos dan sewa yang Anda isi di sini ikut terbawa.", "In Kozin the contract is filled in from the tenant's details, sent on WhatsApp and signed on their phone (Pro plan). The kos name and rent you typed here come along.")}
        </TakeAlong>
      )}
      <section>
        <h2>{t("Contoh tata tertib kos", "House rules for a kos")}</h2>
        <Paper text={DEFAULT_RULES} name={t("tata tertib", "house rules")} copy={t("Salin tata tertib", "Copy the rules")} />
      </section>
      <section>
        <h2>{t("Contoh kontrak rumah kontrakan", "Contract for a whole house")}</h2>
        <Paper text={fillContract(HOUSE_BODY, fill)} name={t("rumah kontrakan", "whole house")} copy={t("Salin kontrak", "Copy the contract")} />
      </section>
    </>
  );
}
