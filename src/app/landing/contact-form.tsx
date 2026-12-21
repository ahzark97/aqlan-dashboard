"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { keepOnError } from "@/lib/submit";
import { sendContact, type ContactState } from "./actions";

export function ContactForm() {
  const t = useT();
  const [state, action, pending] = useActionState(sendContact, {} as ContactState);

  if (state.ok) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900 ring-1 ring-emerald-200">
        <p className="font-semibold">{t("Pesan terkirim. Terima kasih!", "Message sent. Thank you!")}</p>
        <p className="mt-1 text-sm">{t("Balasan akan masuk ke email Anda.", "The reply will come to your email.")}</p>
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
