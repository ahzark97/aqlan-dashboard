"use client";

import { useState } from "react";
import { ArrowRight, UserSearch, Users } from "lucide-react";
import { inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { buttonQuiet } from "@/components/ledger";
import { Select } from "@/components/select";
import { WaBubble, WaChat, WhatsAppLogo } from "@/components/wa-chat";
import { LIBRARY, fillBody, forGroup, type Audience, type FillKey } from "@/lib/wa-library";
import { rp, type DemoRoom } from "./demo";

// The ready-made messages, in the app's own words, filled in for the sample
// kos. Nothing is sent: a tap only shows what would happen.
const PICKS: Record<Audience, string[]> = {
  calon: ["perkenalan", "harga", "survei", "dp", "tindak_lanjut", "penuh"],
  penghuni: ["selamat_datang", "air_listrik", "token", "tamu", "perpanjang", "libur"],
};
const first = (r: DemoRoom) => r.tenant!.split(" ")[0];

export function DemoMessages({ rooms }: { rooms: DemoRoom[] }) {
  const t = useT();
  const [audience, setAudience] = useState<Audience>("calon");
  const [key, setKey] = useState(PICKS.calon[0]);
  const [name, setName] = useState("Dina");
  const [to, setTo] = useState("all");
  const [sent, setSent] = useState(0); // how many have gone out
  const tenants = rooms.filter((r) => r.status === "terisi").sort((a, b) => a.code.localeCompare(b.code));
  const everyone = audience === "penghuni" && to === "all";
  const group = audience === "penghuni" && to === "group";
  const finished = everyone ? sent >= tenants.length : sent > 0;
  // The person whose message is shown: the one after the last that was sent.
  const person = everyone ? tenants[Math.min(sent, tenants.length - 1)] : (tenants.find((r) => r.code === to) ?? tenants[0]);
  const empty = rooms.filter((r) => r.status === "kosong");

  const values: Partial<Record<FillKey, string>> = {
    nama: audience === "calon" ? name.trim() : first(person),
    kamar: audience === "calon" ? (empty[0]?.code ?? "1-3") : person.code,
    tanggal: key === "perpanjang" ? "31 Januari" : "Jumat, 8 Januari",
    jam: "10.00",
    catatan: "listrik padam sementara",
    kos: "Kos Melati",
    alamat: "Jl. Contoh No. 5, Jakarta",
    harga: `${rp(1800000)} per bulan`,
    kamar_kosong: empty.map((r) => `${r.code} (lantai ${r.floor})`).join(", ") || "sedang penuh",
    deposit: rp(500000),
    dp: rp(600000),
    rekening: "Bank Contoh 000-111-222 a.n. Ratna",
    tarif_tamu: `${rp(50000)} per orang per malam`,
    aturan_tamu: "Tamu menginap diberitahukan dulu ke pemilik atau penjaga.",
    penjaga: "Pak Joko",
    no_penjaga: "0812-0000-0000",
    wifi: "KosMelati, kata sandi: contoh123",
    kode_gerbang: "0000",
  };
  const body = LIBRARY.find((m) => m.key === key)!.body;
  const text = fillBody(group ? forGroup(body) : body, values);
  const pick = (k: string) => { setKey(k); setSent(0); };

  return (
    <>
      <div role="radiogroup" aria-label={t("Untuk siapa", "For whom")} className="grid grid-cols-2 gap-1 rounded-xl bg-seg p-1">
        {([["calon", t("Calon penyewa", "Prospect"), UserSearch], ["penghuni", t("Penghuni", "Tenant"), Users]] as const).map(([v, label, Icon]) => (
          <button key={v} type="button" role="radio" aria-checked={audience === v} onClick={() => { setAudience(v); pick(PICKS[v][0]); }}
            className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold " + (audience === v ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600")}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {PICKS[audience].map((k) => {
          const title = LIBRARY.find((m) => m.key === k)!.title;
          return (
            <button key={k} type="button" aria-pressed={key === k} onClick={() => pick(k)}
              className={"key key-small flex min-h-11 items-center rounded-lg px-3 py-1.5 text-left text-[0.8125rem] font-semibold leading-tight " + (key === k ? "key-on key-down" : "key-plain")}>
              {t(title[0], title[1])}
            </button>
          );
        })}
      </div>
      <div className="grid items-start gap-3 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-3">
          {audience === "calon" ? (
            <label className="block text-sm font-medium">
              {t("Nama calon penyewa", "Prospect's name")}
              <input value={name} maxLength={20} autoComplete="off" onChange={(e) => { setName(e.target.value); setSent(0); }} className={inputClass + " mt-1.5"} />
            </label>
          ) : (
            <div>
              <label htmlFor="demo-to" className="mb-1.5 block text-sm font-medium">{t("Kirim ke", "Send to")}</label>
              <Select id="demo-to" value={to} onChange={(e) => { setTo(e.target.value); setSent(0); }} className={inputClass}>
                <option value="all">{t(`Semua penghuni (${tenants.length}), satu per satu`, `Every tenant (${tenants.length}), one by one`)}</option>
                <option value="group">{t("Grup WhatsApp", "WhatsApp group")}</option>
                {tenants.map((r) => <option key={r.code} value={r.code}>{`${r.code} · ${r.tenant}`}</option>)}
              </Select>
            </div>
          )}
          {everyone && (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
                <span className="block h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${(sent / tenants.length) * 100}%` }} />
              </span>
              <span aria-live="polite" className="text-sm font-semibold tabular-nums">{t(`${sent} dari ${tenants.length}`, `${sent} of ${tenants.length}`)}</span>
            </div>
          )}
          <button type="button" onClick={() => setSent(finished ? 0 : sent + 1)} className={finished ? buttonQuiet + " w-full" : "key key-green inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"}>
            {finished ? t("Coba lagi", "Try again") : (
              <>
                <WhatsAppLogo className="h-4 w-4 shrink-0" />
                {group ? t("Kirim ke grup", "Send to the group") : everyone ? t(`Kirim ke ${first(person)}, ${person.code}`, `Send to ${first(person)}, ${person.code}`) : t("Kirim di WhatsApp", "Send on WhatsApp")}
                {everyone && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </>
            )}
          </button>
          <p className="text-xs text-stone-600">
            {t("Di aplikasi, WhatsApp terbuka dengan teks ini dan Anda yang menekan kirim. Di demo ini tidak ada yang terkirim.", "In the app, WhatsApp opens with this text and you press send. Nothing is sent in this demo. Messages are in Indonesian.")}
          </p>
        </div>
        <WaChat
          name={group ? "Grup Kos Melati" : audience === "calon" ? name.trim() || "?" : person.tenant!}
          status={finished ? t("Terkirim (contoh)", "Sent (sample)") : t("Draf siap, tinggal Anda kirim", "Draft ready for you to send")}
          className="min-h-64"
        >
          <WaBubble key={`${key}${to}${sent}`} time="09.41" foot={finished ? undefined : t("Draf", "Draft")} className={"whitespace-pre-line " + (finished ? "wa-sent" : "")}>
            {text}
          </WaBubble>
        </WaChat>
      </div>
    </>
  );
}
