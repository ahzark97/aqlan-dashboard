"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, MailCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { signUp, type SignUpState } from "./actions";
import { keepOnError } from "@/lib/submit";

const INPUT =
  "block w-full rounded-xl border border-stone-300 bg-white py-3 pl-11 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

// Email and password. code: the staff invite this account is for.
export function SignUpForm({ code }: { code?: string }) {
  const [state, action, pending] = useActionState<SignUpState, FormData>(signUp, { error: null, sent: false, email: "" });
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [show, setShow] = useState(false);
  const t = useT();

  if (state.sent) {
    return (
      <div role="status" className="rounded-xl bg-emerald-50 px-4 py-5 text-center ring-1 ring-emerald-200">
        <MailCheck className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
        <p className="mt-2 font-semibold text-stone-900">{t("Satu langkah lagi: buka email Anda", "One more step: open your email")}</p>
        <p className="mt-1 text-sm text-stone-600">
          {t(`Ketuk tautan yang kami kirim ke ${state.email}, lalu setup properti Anda langsung terbuka. Tidak ada? Cek folder Spam.`, `Tap the link we sent to ${state.email} and your setup opens right away. Not there? Check Spam.`)}
        </p>
        <p className="mt-3 text-sm text-stone-600">
          {t("Sudah pernah daftar dengan email ini? ", "Already signed up with this email? ")}
          <Link href="/login" className="font-semibold text-emerald-800 underline">{t("Masuk", "Sign in")}</Link>
        </p>
      </div>
    );
  }

  return (
    <form action={action} onSubmit={keepOnError(action)} className="space-y-4" noValidate>
      {code && <input type="hidden" name="kode" value={code} />}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="space-y-1.5">
        <label htmlFor="su-email" className="block text-sm font-medium text-stone-700">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
          <input id="su-email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.email} className={INPUT + " pr-3.5"} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="su-password" className="block text-sm font-medium text-stone-700">{t("Kata sandi", "Password")}</label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
          <input
            id="su-password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            minLength={10}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="su-hint"
            className={INPUT + " pr-12"}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            aria-label={show ? t("Sembunyikan kata sandi", "Hide password") : t("Tampilkan kata sandi", "Show password")}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-stone-500 hover:text-emerald-700"
          >
            {show ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        <p id="su-hint" className="text-xs text-stone-500">{t("Minimal 10 karakter, dengan 1 huruf besar dan 1 angka.", "At least 10 characters, with 1 capital letter and 1 number.")}</p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-stone-700">
        <input type="checkbox" name="setuju" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
        <span>
          {t("Saya setuju dengan ", "I agree to the ")}
          <Link href="/ketentuan" target="_blank" className="font-semibold text-emerald-800 underline">{t("Ketentuan layanan", "Terms of service")}</Link>
          {t(" dan ", " and the ")}
          <Link href="/privasi" target="_blank" className="font-semibold text-emerald-800 underline">{t("Kebijakan privasi", "Privacy policy")}</Link>.
        </span>
      </label>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="key key-teal flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-base font-semibold">
        {pending ? t("Membuat akun…", "Creating account…") : t("Buat akun", "Create account")}
      </button>
    </form>
  );
}
