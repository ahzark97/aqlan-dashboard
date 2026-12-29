"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { Field, inputClass } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { formatDate, rupiah } from "@/lib/format";
import { askClose, cancelClose, tellKozin } from "./actions";

export type Facts = {
  name: string; founding: boolean; closing_on: string | null; living: number; tenants: number; deposits: number; unpaid: number;
  payments: number; staff: number; owners: number; units: number; paid_until: string | null; paying: boolean;
};

export function CancelClose() {
  const t = useT();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button type="button" disabled={busy} onClick={() => start(async () => setError(await cancelClose()))} className="key key-gold inline-flex min-h-12 items-center rounded-xl px-6 font-semibold max-sm:w-full max-sm:justify-center">
        {busy ? t("Membatalkan…", "Cancelling…") : t("Batalkan, akun tetap ada", "Cancel, keep the account")}
      </button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}

// A few words to Kozin, without leaving the page. Optional: deleting goes on without it.
function Tell({ reason, email }: { reason: "sulit" | "lain"; email: string }) {
  const t = useT();
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (sent) return <p role="status" className="rounded-xl bg-white px-4 py-3 font-medium text-emerald-900 ring-1 ring-emerald-200">{t("Terkirim, terima kasih. Kami balas ke email akun Anda.", "Sent, thank you. We'll reply to your account's email.")}</p>;
  return (
    <div className="space-y-3">
      <Field label={t("Pesan untuk Kozin (opsional)", "Message to Kozin (optional)")} htmlFor="tell" error={error}>
        <textarea id="tell" rows={3} maxLength={2000} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} className={inputClass} />
      </Field>
      <button type="button" disabled={busy || text.trim().length < 5} onClick={() => start(async () => { const e = await tellKozin(reason, text).catch(() => t("Belum terkirim. Coba lagi.", "Not sent. Try again.")); setError(e); setSent(!e); })} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{busy ? t("Mengirim…", "Sending…") : t("Kirim pesan", "Send message")}</button>
      <p className="text-stone-600">{t("Atau tulis ke ", "Or write to ")}<a href={`mailto:${email}`} className="font-semibold text-emerald-800 underline">{email}</a>.</p>
    </div>
  );
}

// Three steps, one after the other: why (with what may solve it), what goes
// (each point ticked), and the kos's own name. Honest on purpose: leaving stays
// possible at every step, and nothing is deleted for 14 days.
export function CloseSteps({ facts: f, free, canBackup, email }: { facts: Facts; free: boolean; canBackup: boolean; email: string }) {
  const t = useT(), lang = useLang();
  const [ask, popup] = useAsk();
  const [why, setWhy] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const go = (href: string, label: string) => <Link href={href} className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{label}</Link>;
  const backup = canBackup ? go("/pengaturan/backup", t("Unduh salinan data", "Download my data")) : null;

  const REASONS: [id: string, label: string, help: string, action: ReactNode][] = [
    ["mahal", t("Terlalu mahal", "Too expensive"), free ? t("Anda sudah di paket Free: tidak ada tagihan dan tidak ada batas waktu. Akunnya boleh dibiarkan saja.", "You're on Free: nothing to pay and no time limit. You can simply leave the account as it is.") : f.units > 10 ? t("Bayar per tahun lebih murah daripada per bulan. Paket Free juga ada, tapi hanya muat 10 kamar.", "Paying per year costs less than per month. There's also Free, but it only holds 10 rooms.") : t("Paket Free tetap gratis tanpa batas waktu, sampai 10 kamar. Data Anda tidak hilang kalau pindah ke sana.", "Free stays free without a time limit, up to 10 rooms. You keep your data if you move there."), free ? null : go("/langganan", f.units > 10 ? t("Lihat harga tahunan", "See the yearly price") : t("Lihat paket Free", "See the Free plan"))],
    ["sulit", t("Sulit dipakai atau ada yang kurang", "Hard to use, or something is missing"), t("Ceritakan apa yang menyulitkan, bisa jadi sudah ada caranya.", "Tell us what's difficult; there may already be a way."), <Tell key="sulit" reason="sulit" email={email} />],
    ["coba", t("Cuma mencoba atau salah daftar", "Just trying, or signed up by mistake"), t("Tidak masalah. Tidak ada yang ditagih otomatis, jadi akunnya juga boleh dibiarkan.", "No problem. Nothing is charged automatically, so you can also leave the account."), null],
    ["tutup", t("Kosnya dijual atau tutup", "The kos is sold or closing"), t("Catatan sewa, pembayaran, dan deposit bisa masih dibutuhkan, misalnya untuk pajak atau kalau penghuni bertanya. Simpan salinannya dulu.", "You may still need the rent, payment and deposit records, for tax or a tenant's question. Keep a copy first."), backup],
    ["pindah", t("Pindah ke aplikasi lain", "Moving to another app"), t("Salinan data Anda berisi Excel yang bisa dibuka di mana saja. Unduh dulu sebelum pergi.", "Your copy includes an Excel file that opens anywhere. Download it before you go."), backup],
    ["privasi", t("Khawatir soal data pribadi", "Worried about personal data"), t("Foto KTP hanya bisa dibuka akun pemilik, dan bisa dihapus satu per satu di halaman kamar tanpa menutup akun. Login dua langkah menambah pengaman.", "Only owner accounts can open ID photos, and you can delete them one by one on a room's page without closing the account. Two-step sign-in adds protection."), go("/akun/dua-langkah", t("Atur login dua langkah", "Set up two-step sign-in"))],
    ["lain", t("Alasan lain", "Another reason"), t("Kalau ada yang bisa kami perbaiki, kabari kami.", "If there's something we can fix, tell us."), <Tell key="lain" reason="lain" email={email} />],
  ];
  const picked = REASONS.find(([id]) => id === why);

  const points: [id: string, text: string][] = [
    ...(f.living ? [["penghuni", t(`${f.living} penghuni masih tercatat tinggal atau memesan. Saya sudah punya cara lain untuk menagih mereka.`, `${f.living} tenants still live here or have booked. I have another way to bill them.`)] as [string, string]] : []),
    ...(f.deposits ? [["deposit", t(`Deposit ${rupiah(f.deposits)} milik penghuni masih saya pegang. Jumlah per orangnya sudah saya catat di tempat lain.`, `I still hold ${rupiah(f.deposits)} in tenants' deposits. I've noted the amount per person elsewhere.`)] as [string, string]] : []),
    ...(f.unpaid ? [["tunggakan", t(`Tagihan ${rupiah(f.unpaid)} yang belum dibayar tidak bisa dilihat lagi.`, `Unpaid bills of ${rupiah(f.unpaid)} can no longer be seen.`)] as [string, string]] : []),
    ...(f.paid_until ? [["paket", t(`Paket saya sudah dibayar sampai ${formatDate(f.paid_until, lang)}. Sisanya hangus.`, `My plan is paid until ${formatDate(f.paid_until, lang)}. The rest is lost.`)] as [string, string]] : []),
    ...(f.staff || f.owners > 1 ? [["tim", t(`Login ${[f.staff ? `${f.staff} staf` : "", f.owners > 1 ? `${f.owners - 1} pemilik lain` : ""].filter(Boolean).join(" dan ")} ikut dihapus.`, `The logins of ${[f.staff ? `${f.staff} staff` : "", f.owners > 1 ? `${f.owners - 1} other owner(s)` : ""].filter(Boolean).join(" and ")} are deleted too.`)] as [string, string]] : []),
    ["akhir", t("Setelah 14 hari, data tidak bisa dikembalikan.", "After 14 days, the data can't be brought back.")],
  ];
  const same = name.trim().toLowerCase() === f.name.trim().toLowerCase();
  const back = (n: number) => <button type="button" onClick={() => setStep(n)} className="key key-plain key-small min-h-11 rounded-xl px-5 text-sm font-semibold">{t("Kembali", "Back")}</button>;
  const keep = <Link href="/" className="key key-gold inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold">{t("Tidak jadi, tetap pakai", "Keep my account")}</Link>;
  const card = "slab space-y-4 rounded-2xl bg-white p-5 sm:p-6";

  if (f.paying) return <p className={card}>{t("Masih ada pembayaran langganan yang diproses. Tunggu sampai selesai atau kedaluwarsa (paling lama 24 jam), lalu buka halaman ini lagi.", "A subscription payment is still being processed. Wait until it finishes or expires (24 hours at most), then open this page again.")}</p>;
  return (
    <section className={card} aria-live="polite">
      <p className="text-sm font-semibold text-stone-600">{t(`Langkah ${step} dari 3`, `Step ${step} of 3`)}</p>
      {step === 1 && (
        <>
          <fieldset>
            <legend className="font-display text-lg font-bold">{t("Kenapa ingin berhenti?", "Why do you want to stop?")}</legend>
            <div className="mt-3 space-y-2">
              {REASONS.map(([id, label, help, action]) => (
                <div key={id} className={"rounded-xl ring-1 " + (why === id ? "bg-emerald-50 ring-emerald-700" : "ring-stone-200")}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 font-medium">
                    <input type="radio" name="why" value={id} checked={why === id} onChange={() => setWhy(id)} className="h-5 w-5 accent-emerald-700" />{label}
                  </label>
                  {why === id && <div className="space-y-3 px-4 pb-4 text-sm text-stone-700"><p>{help}</p>{action}</div>}
                </div>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button type="button" disabled={!picked} onClick={() => setStep(2)} className="key key-plain min-h-11 rounded-xl px-5 text-sm font-semibold">{t("Lanjut hapus akun", "Continue deleting")}</button>
            {keep}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <div>
            <h2 className="text-lg">{t("Yang ikut hilang", "What goes with it")}</h2>
            <p className="text-sm text-stone-600">{t(`${f.units} kamar, ${f.tenants} penghuni (termasuk yang sudah keluar), dan ${f.payments} catatan pembayaran. Centang semuanya untuk lanjut.`, `${f.units} rooms, ${f.tenants} tenants (past ones too) and ${f.payments} payment records. Tick every point to continue.`)}</p>
          </div>
          <ul className="space-y-2">
            {points.map(([id, text]) => (
              <li key={id}><label className="flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3 text-sm ring-1 ring-stone-200">
                <input type="checkbox" checked={ticked.has(id)} onChange={(e) => { const n = new Set(ticked); if (e.target.checked) n.add(id); else n.delete(id); setTicked(n); }} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />{text}
              </label></li>
            ))}
          </ul>
          <p className="rounded-xl bg-stone-50 px-4 py-3 text-sm text-stone-700">{t("Salinan semua data bisa diunduh selama 14 hari setelah permintaan ini, di paket apa pun.", "You can download a copy of all your data for 14 days after this request, on any plan.")}</p>
          <div className="flex flex-wrap justify-end gap-2.5">
            {back(1)}
            <button type="button" disabled={points.some(([id]) => !ticked.has(id))} onClick={() => setStep(3)} className="key key-plain min-h-11 rounded-xl px-5 text-sm font-semibold">{t("Lanjut", "Continue")}</button>
            {keep}
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <div>
            <h2 className="text-lg">{t("Terakhir, tulis nama kosnya", "Last, type the name of your kos")}</h2>
            <p className="text-sm text-stone-600">{t("Akun dihapus 14 hari dari sekarang. Sampai saat itu Anda bisa membatalkannya dengan sekali ketuk.", "The account is deleted 14 days from now. Until then you can cancel with one tap.")}</p>
          </div>
          <Field label={t(`Tulis: ${f.name}`, `Type: ${f.name}`)} htmlFor="kos-name" error={error}>
            <input id="kos-name" value={name} autoComplete="off" autoCapitalize="off" onChange={(e) => { setName(e.target.value); setError(null); }} className={inputClass} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2.5">
            {back(2)}
            <button type="button" disabled={!same || busy} className="key key-red min-h-11 rounded-xl px-5 text-sm font-semibold"
              onClick={() => ask({ title: t(`Hapus akun ${f.name}?`, `Delete the ${f.name} account?`), yes: t("Ya, hapus dalam 14 hari", "Yes, delete in 14 days"),
                body: t("Semua pemilik mendapat email, dan sekali lagi 3 hari sebelum dihapus.", "Every owner gets an email, and another 3 days before it's deleted."),
                run: () => start(async () => setError(await askClose(name, why!))) })}>
              {busy ? t("Menyimpan…", "Saving…") : t("Hapus akun", "Delete account")}
            </button>
            {keep}
          </div>
        </>
      )}
      {popup}
    </section>
  );
}
