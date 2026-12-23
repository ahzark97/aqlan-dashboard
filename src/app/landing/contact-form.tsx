"use client";

import { useActionState } from "react";
import Link from "next/link";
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
        <p className="mt-1 text-sm">{open ? t("Balasan akan masuk ke email Anda.", "The reply will come to your email.") : t("Kabar pendaftaran akan masuk ke email Anda.", "News about sign-up will come to your email.")}</p>
      </div>
    );
  }

  const bands: [string, string][] = [
    ["1-3", t("1–3 kamar", "1–3 rooms")],
    ["4-15", t("4–15 kamar", "4–15 rooms")],
    ["16-30", t("16–30 kamar", "16–30 rooms")],
    ["30+", t("Lebih dari 30", "More than 30")],
    ["multi", t("Lebih dari 1 lokasi", "More than 1 location")],
  ];

  const field = (id: string) =>
    state.field === id ? { "aria-invalid": true as const, "aria-describedby": "c-error" } : {};

  return (
    <form onSubmit={keepOnError(action)} className="space-y-3" noValidate>
      {/* Hidden from people; bots fill it and are ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-stone-800">
          {t("Nama", "Name")}
          <input id="c-name" name="name" required maxLength={80} autoComplete="name" className={inputClass + " mt-1"} {...field("c-name")} />
        </label>
        <label className="block text-sm font-semibold text-stone-800">
          Email
          <input id="c-email" name="email" type="email" required maxLength={120} autoComplete="email" className={inputClass + " mt-1"} {...field("c-email")} />
        </label>
      </div>
      <label className="block text-sm font-semibold text-stone-800">
        {t("Nama kos (opsional)", "Kos name (optional)")}
        <input name="kos" maxLength={80} className={inputClass + " mt-1"} />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold text-stone-800">
          {t("Berapa jumlah kamar kos Anda saat ini?", "How many rooms does your kos have now?")}{" "}
          <span className="font-normal text-stone-500">{t("(opsional)", "(optional)")}</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {bands.map(([v, label]) => (
            <label key={v} className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 has-checked:bg-brand has-checked:text-cream has-checked:ring-brand has-focus-visible:ring-2 has-focus-visible:ring-emerald-600">
              <input type="radio" name="room_band" value={v} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold text-stone-800">
        {t("Pertanyaan (opsional)", "Question (optional)")}
        <textarea name="message" rows={3} maxLength={2000} className={inputClass + " mt-1"}
          placeholder={t("mis. Bisa untuk kos campur?", "e.g. Does it work for a mixed kos?")} />
      </label>
      {state.error && (
        <p id="c-error" role="alert" className="text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      <p className="text-sm text-stone-600">
        {t("Data ini hanya dipakai untuk menghubungi Anda soal Kozin.", "We only use this to contact you about Kozin.")}{" "}
        <Link href="/privasi" className="font-semibold underline">
          {t("Kebijakan privasi", "Privacy policy")}
        </Link>
      </p>
      <button type="submit" disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
        {pending ? t("Mengirim…", "Sending…") : open ? t("Kirim pertanyaan", "Send question") : t("Gabung daftar tunggu", "Join the waitlist")}
      </button>
    </form>
  );
}

