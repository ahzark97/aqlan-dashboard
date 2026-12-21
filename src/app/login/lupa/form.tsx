"use client";

import { useActionState } from "react";
import { Mail, MailCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { requestReset, type ResetRequestState } from "../password-actions";

const initial: ResetRequestState = { error: null, sent: false, email: "" };

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestReset, initial);
  const t = useT();

  if (state.sent) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 px-4 py-5 text-center ring-1 ring-emerald-200">
        <MailCheck className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
        <p className="mt-2 font-semibold text-stone-900">{t("Cek email Anda", "Check your email")}</p>
        <p className="mt-1 text-sm text-stone-600">
          {t(
            `Kalau ${state.email} terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Cek juga folder Spam. Tautan berlaku 1 jam.`,
            `If ${state.email} has an account, a link to set a new password is on its way. Check Spam too. The link works for 1 hour.`,
          )}
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="reset-email" className="block text-sm font-medium text-stone-700">
          Email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
          <input
            id="reset-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={state.email}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "reset-error" : undefined}
            className="block w-full rounded-xl border border-stone-300 bg-white py-3 pl-11 pr-3.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
          />
        </div>
      </div>
      {state.error && (
        <p id="reset-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center rounded-xl bg-brand px-5 py-3 text-base font-semibold text-cream shadow-sm hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? t("Mengirim…", "Sending…") : t("Kirim tautan", "Send link")}
      </button>
    </form>
  );
}
