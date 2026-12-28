"use client";

import { useActionState, useState } from "react";
import { Keyboard, Smartphone } from "lucide-react";
import { CodeInput } from "@/components/code-input";
import { CopyButton } from "@/components/copy-button";
import { inputClass } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { formatDate } from "@/lib/format";
import type { Device } from "@/lib/second-step";
import { confirmDevice, removeDevice, startDevice, type StepState } from "./actions";

const START: StepState = { error: null };
const KEY = "key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold";
const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{text}</p> : null);

export function AddDevice({ first }: { first: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(startDevice, START);
  if (state.setup) return <ScanDevice key={state.setup.id} setup={state.setup} />;
  return (
    <form action={action} className="space-y-3">
      {!first && <input name="nama" maxLength={40} aria-label={t("Nama HP cadangan", "Name of the spare phone")} placeholder={t("Nama, mis. HP istri", "Name, e.g. My wife's phone")} className={inputClass} />}
      <Problem text={state.error} />
      <button type="submit" disabled={pending} className={KEY}>{pending ? t("Menyiapkan…", "Preparing…") : first ? t("Nyalakan", "Turn on") : t("Tambah HP cadangan", "Add a spare phone")}</button>
    </form>
  );
}

function ScanDevice({ setup }: { setup: NonNullable<StepState["setup"]> }) {
  const t = useT();
  const [state, action, pending] = useActionState(confirmDevice.bind(null, setup.id), START);
  if (state.ok) return <p role="status" className="text-sm text-emerald-800">{state.ok}</p>;
  const step = (n: number, body: React.ReactNode) => (
    <li className="flex gap-3">
      <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-on-gold">{n}</span>
      <div className="min-w-0 flex-1 space-y-3 pt-0.5 text-sm text-stone-700">{body}</div>
    </li>
  );
  return (
    <ol className="space-y-5">
      {step(1, t("Pasang aplikasi autentikator di HP, misalnya Google Authenticator atau Bitwarden Authenticator.", "Install an authenticator app on your phone, such as Google Authenticator or Bitwarden Authenticator."))}
      {step(2, (
        <>
          <p>{t("Di aplikasi itu, pindai QR ini.", "In that app, scan this QR code.")}</p>
          <div role="img" aria-label={t("QR untuk aplikasi autentikator", "QR code for the authenticator app")} className="w-44 rounded-xl p-3 [&>svg]:h-auto [&>svg]:w-full" style={{ background: "#fff" }} dangerouslySetInnerHTML={{ __html: setup.qr }} />
          <details>
            <summary className="key key-plain key-small mb-3 inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-semibold"><Keyboard className="h-4 w-4 text-gold-600" aria-hidden="true" />{t("Tidak bisa memindai?", "Can't scan it?")}</summary>
            <p className="mb-2">{t("Pilih masukkan kunci secara manual, lalu tempel ini. Jangan bagikan ke siapa pun.", "Choose to enter a key by hand, then paste this. Never share it.")}</p>
            <p className="mb-2 break-all rounded-lg bg-stone-50 px-3 py-2 font-mono text-xs ring-1 ring-stone-200">{setup.secret}</p>
            <CopyButton text={setup.secret} label={t("Salin kunci", "Copy key")} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold" />
          </details>
        </>
      ))}
      {step(3, (
        <form action={action} className="space-y-3" noValidate>
          <p>{t("Ketik kode yang tampil di aplikasi.", "Type the code the app shows.")}</p>
          <CodeInput id="kode-baru" />
          <Problem text={state.error} />
          <button type="submit" disabled={pending} className={KEY}>{pending ? t("Memeriksa…", "Checking…") : t("Selesai", "Done")}</button>
        </form>
      ))}
    </ol>
  );
}

export function DeviceRow({ device, last }: { device: Device; last: boolean }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(removeDevice.bind(null, device.id), START);
  return (
    <li className="space-y-3 px-4 py-3 sm:px-5">
      <div className="flex items-center gap-4">
        <Smartphone className="h-5 w-5 shrink-0 text-stone-500" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium text-stone-900">{device.name}</span>
          <span className="block text-sm text-stone-600">{t(`Sejak ${formatDate(device.since, lang)}`, `Since ${formatDate(device.since, lang)}`)}</span>
        </span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="key key-plain key-danger key-small min-h-11 rounded-lg px-3 text-sm font-semibold">{last ? t("Matikan", "Turn off") : t("Hapus", "Remove")}</button>
      </div>
      {open && (
        <form action={action} className="space-y-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200" noValidate>
          <p className="text-sm text-stone-700">{last ? t("Setelah ini, akun Anda hanya dijaga kata sandi. Ketik kode untuk mematikan.", "After this only your password protects the account. Type a code to turn it off.") : t("Ketik kode dari salah satu HP Anda untuk menghapus.", "Type a code from any of your phones to remove it.")}</p>
          <CodeInput id={`kode-${device.id}`} />
          <Problem text={state.error} />
          <button type="submit" disabled={pending} className="key key-plain key-small min-h-11 rounded-xl px-5 font-semibold text-red-700">{pending ? t("Memeriksa…", "Checking…") : last ? t("Matikan login dua langkah", "Turn off two-step sign-in") : t("Hapus HP ini", "Remove this phone")}</button>
        </form>
      )}
    </li>
  );
}
