"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Lock, Plus } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { sendContact, type ContactState } from "./actions";

// open: sign-up is open, so this is a question form, not a waitlist.
export function ContactForm({ open }: { open: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(sendContact, {} as ContactState);

  if (state.ok) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900 ring-1 ring-emerald-200">
        <p className="font-semibold">{open ? t("Pesan terkirim. Terima kasih!", "Message sent. Thank you!") : t("Anda sudah masuk daftar tunggu. Terima kasih!", "You're on the waitlist. Thank you!")}</p>
        <p className="mt-1 text-sm">{open ? t("Saya balas lewat email atau WhatsApp.", "I'll reply by email or WhatsApp.") : t("Saya kabari lewat email begitu pendaftaran dibuka.", "I'll email you when sign-up opens.")}</p>
      </div>
    );
  }

  // 1-10 is Free, 11 and up Pro, 2+ kos Juragan.
  // [value, on the button, read aloud]
  const bands: [string, string, string][] = [
    ["1-10", "1–10", t("1–10 kamar atau rumah", "1–10 rooms or houses")],
    ["11-30", "11–30", t("11–30 kamar atau rumah", "11–30 rooms or houses")],
    ["30+", "30+", t("Lebih dari 30 kamar atau rumah", "More than 30 rooms or houses")],
    ["multi", t("2+ properti", "2+ properties"), t("Lebih dari 1 lokasi", "More than 1 location")],
  ];
  const label = "block text-sm font-semibold text-stone-800";

  const field = (id: string) =>
    state.field === id ? { "aria-invalid": true as const, "aria-describedby": "c-error" } : {};

  return (
    <form onSubmit={keepOnError(action)} className="space-y-4" noValidate>
      {/* Hidden from people; bots fill it and are ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          {t("Nama", "Name")}
          <input id="c-name" name="name" required maxLength={80} autoComplete="name" className={inputClass + " mt-1.5"} {...field("c-name")} />
        </label>
        {open ? (
          <label className={label}>
            {t("Email atau WhatsApp", "Email or WhatsApp")}
            <input id="c-contact" name="contact" required maxLength={120} autoComplete="email" placeholder={t("nama@email.com atau 0812…", "name@email.com or 0812…")} className={inputClass + " mt-1.5"} {...field("c-contact")} />
          </label>
        ) : (
          <label className={label}>
            Email
            <input id="c-email" name="email" type="email" required maxLength={120} autoComplete="email" className={inputClass + " mt-1.5"} {...field("c-email")} />
          </label>
        )}
        {open && (
          <label className={label + " sm:col-span-2"}>
            {t("Pertanyaan", "Question")}
            <textarea id="c-message" name="message" rows={3} required maxLength={2000} className={inputClass + " mt-1.5"} placeholder={t("mis. Bisa untuk kost dan kontrakan?", "e.g. Does it work for a kos and houses?")} {...field("c-message")} />
          </label>
        )}
      </div>
      {/* Three things are enough to answer; the rest is optional. */}
      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-emerald-800">
          <Plus className="h-4 w-4 transition-transform group-open:rotate-45" aria-hidden="true" />
          {open ? t("Ceritakan properti Anda (opsional)", "Tell us about your property (optional)") : t("Tambah detail atau pertanyaan (opsional)", "Add details or a question (optional)")}
        </summary>
        <div className="mt-2 space-y-4">
          <fieldset>
            <legend className={label}>{t("Jumlah kamar atau rumah", "Number of rooms or houses")}</legend>
            <div className="mt-1.5 grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5 sm:grid-cols-4">
              {bands.map(([v, short, long]) => (
                <label key={v} className="key key-plain key-small flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-2 text-sm max-[22rem]:px-1 font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-600">
                  <input type="radio" name="room_band" value={v} aria-label={long} className="sr-only" />
                  {short}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={label}>
            {t("Nama kos atau kontrakan", "Name of your kos or rental")}
            <input name="kos" maxLength={80} className={inputClass + " mt-1.5"} />
          </label>
          {!open && (
            <>
              <label className={label}>
                WhatsApp
                <input id="c-whatsapp" name="whatsapp" type="tel" inputMode="tel" maxLength={40} autoComplete="tel" placeholder="0812…" className={inputClass + " mt-1.5"} {...field("c-whatsapp")} />
              </label>
              <label className={label}>
                {t("Pertanyaan", "Question")}
                <textarea name="message" rows={3} maxLength={2000} className={inputClass + " mt-1.5"} />
              </label>
            </>
          )}
        </div>
      </details>
      {state.error && (
        <p id="c-error" role="alert" className="text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="key key-gold inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 font-semibold disabled:opacity-60">
        {pending ? t("Mengirim…", "Sending…") : open ? t("Kirim pertanyaan", "Send question") : t("Gabung daftar tunggu", "Join the waitlist")}
      </button>
      <p className="flex items-start justify-center gap-2 text-sm font-medium text-stone-700">
        <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        {t("Foto KTP penghuni hanya bisa dibuka akun pemilik, staf tidak bisa.", "Only the owner's account can open tenants' KTP photos, staff can't.")}
      </p>
      <p className="text-center text-xs text-stone-600">
        {t("Hanya untuk menghubungi Anda soal Kozin.", "Only used to contact you about Kozin.")}{" "}
        <Link href="/privasi" className="font-semibold underline">
          {t("Privasi", "Privacy")}
        </Link>
      </p>
    </form>
  );
}

