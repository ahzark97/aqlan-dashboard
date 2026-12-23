"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { setNewPassword, type NewPasswordState } from "../password-actions";

const initial: NewPasswordState = { error: null };
const INPUT =
  "block w-full rounded-xl border border-stone-300 bg-white py-3 pl-11 pr-12 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

export function NewPasswordForm({ email, askCurrent }: { email: string; askCurrent: boolean }) {
  const [state, action, pending] = useActionState(setNewPassword, initial);
  const [show, setShow] = useState(false);
  const t = useT();

  return (
    <form action={action} className="space-y-4" noValidate>
      {/* Lets password managers save the new password under the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      {[
        ...(askCurrent
          ? [{ id: "current", label: t("Kata sandi lama", "Current password"), hint: t("Lupa? Keluar dulu, lalu pakai \u201cLupa kata sandi\u201d di halaman masuk.", "Forgot it? Log out, then use \u201cForgot password\u201d on the sign-in page.") }]
          : []),
        { id: "password", label: t("Kata sandi baru", "New password"), hint: t("Minimal 10 karakter, dengan 1 huruf besar dan 1 angka.", "At least 10 characters, with 1 capital letter and 1 number.") },
        { id: "again", label: t("Ulangi kata sandi baru", "Repeat the new password"), hint: null },
      ].map((f) => (
        <div key={f.id} className="space-y-1.5">
          <label htmlFor={`np-${f.id}`} className="block text-sm font-medium text-stone-700">
            {f.label}
          </label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input
              id={`np-${f.id}`}
              name={f.id}
              type={show ? "text" : "password"}
              autoComplete={f.id === "current" ? "current-password" : "new-password"}
              minLength={f.id === "current" ? undefined : 10}
              required
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "np-error" : f.hint ? `np-${f.id}-hint` : undefined}
              className={INPUT}
            />
            {f.id === "password" && (
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-stone-500 hover:text-emerald-700"
                aria-label={show ? t("Sembunyikan kata sandi", "Hide password") : t("Tampilkan kata sandi", "Show password")}
                aria-pressed={show}
              >
                {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
              </button>
            )}
          </div>
          {f.hint && (
            <p id={`np-${f.id}-hint`} className="text-xs text-stone-500">
              {f.hint}
            </p>
          )}
        </div>
      ))}
      {state.error && (
        <p id="np-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center rounded-xl bg-brand px-5 py-3 text-base font-semibold text-cream shadow-sm hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? t("Menyimpan…", "Saving…") : t("Simpan kata sandi", "Save password")}
      </button>
      <p className="text-xs text-stone-500">{t("Setelah disimpan, perangkat lain yang masih masuk akan dikeluarkan.", "After saving, other devices still signed in are signed out.")}</p>
    </form>
  );
}
