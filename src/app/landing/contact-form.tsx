"use client";

import { useActionState, useState, useTransition } from "react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { saveRoomBand, sendContact, type ContactState } from "./actions";

export function ContactForm() {
  const t = useT();
  const [state, action, pending] = useActionState(sendContact, {} as ContactState);

  if (state.ok) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900 ring-1 ring-emerald-200">
        <p className="font-semibold">{t("Pesan terkirim. Terima kasih!", "Message sent. Thank you!")}</p>
        <p className="mt-1 text-sm">{t("Balasan akan masuk ke email Anda.", "The reply will come to your email.")}</p>
        <RoomSurvey />
      </div>
    );
  }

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
      <label className="block text-sm font-semibold text-stone-800">
        {t("Pesan", "Message")}
        <textarea id="c-message" name="message" required rows={4} maxLength={2000} className={inputClass + " mt-1"}
          placeholder={t("mis. Kabari saya saat pendaftaran dibuka. Kos saya 20 kamar.", "e.g. Let me know when sign-up opens. My kos has 20 rooms.")}
          {...field("c-message")} />
      </label>
      {state.error && (
        <p id="c-error" role="alert" className="text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
        {pending ? t("Mengirim…", "Sending…") : t("Kirim email", "Send email")}
      </button>
    </form>
  );
}

// One optional question after sending: how many rooms the kos has.
function RoomSurvey() {
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const options: [string, string][] = [
    ["1-3", t("1–3 kamar", "1–3 rooms")],
    ["4-15", t("4–15 kamar", "4–15 rooms")],
    ["16-30", t("16–30 kamar", "16–30 rooms")],
    ["30+", t("Lebih dari 30", "More than 30")],
    ["multi", t("Lebih dari 1 lokasi", "More than 1 location")],
  ];
  if (picked) return <p className="mt-4 text-sm font-semibold">{t("Terima kasih, jawaban tersimpan.", "Thanks, answer saved.")}</p>;
  return (
    <div className="mt-4 border-t border-emerald-200 pt-4">
      <p className="text-sm font-semibold">
        {t("Berapa jumlah kamar kos Anda saat ini?", "How many rooms does your kos have now?")}{" "}
        <span className="font-normal">{t("(opsional)", "(optional)")}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <button key={v} type="button" disabled={pending}
            onClick={() => start(async () => { await saveRoomBand(v); setPicked(v); })}
            className="min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-stone-800 ring-1 ring-emerald-300 hover:ring-emerald-600 disabled:opacity-60">
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
