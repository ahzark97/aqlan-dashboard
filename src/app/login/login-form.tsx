"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BedDouble, Crown, Eye, EyeOff, LockKeyhole, LogIn, Mail, UserCog, type LucideIcon } from "lucide-react";
import { login, type LoginState } from "./actions";
import { useT } from "@/components/lang-provider";

const initialState: LoginState = { error: null, email: "" };

type LoginRole = "owner" | "staff" | "tenant";

const ROLES: { value: LoginRole; id: string; en: string; icon: LucideIcon }[] = [
  { value: "owner", id: "Pemilik", en: "Owner", icon: Crown },
  { value: "staff", id: "Staf", en: "Staff", icon: UserCog },
  { value: "tenant", id: "Penghuni", en: "Tenant", icon: BedDouble },
];

const INPUT =
  "block w-full rounded-xl border border-stone-300 bg-white py-3 pl-11 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<LoginRole>("owner");
  const t = useT();

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 block text-sm font-medium text-stone-700">{t("Masuk sebagai", "Sign in as")}</legend>
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-stone-100 p-1.5">
          {ROLES.map((r) => {
            const Icon = r.icon;
            const on = role === r.value;
            return (
              <label
                key={r.value}
                className={
                  "relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600 " +
                  (on ? "bg-white text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")
                }
              >
                <input
                  type="radio"
                  name="role-choice"
                  value={r.value}
                  checked={on}
                  onChange={() => setRole(r.value)}
                  className="sr-only"
                />
                <Icon className="h-5 w-5" aria-hidden="true" />
                {t(r.id, r.en)}
              </label>
            );
          })}
        </div>
      </fieldset>

      {role === "tenant" ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-5 text-center">
          <BedDouble className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
          <p className="mt-2 font-display text-lg font-semibold text-stone-900">{t("Segera hadir", "Coming soon")}</p>
          <p className="mt-1 text-sm text-stone-600">
            {t(
              "Nanti penghuni bisa melihat tagihan dan riwayat bayar sendiri di sini. Untuk sekarang, hubungi pengelola kos lewat WhatsApp.",
              "Soon tenants will see their own bills and payment history here. For now, contact the kos manager on WhatsApp.",
            )}
          </p>
        </div>
      ) : (
        <form action={formAction} className="space-y-4" noValidate>
          <input type="hidden" name="role" value={role} />
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-stone-700">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={state.email}
                className={INPUT + " pr-3.5"}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="password" className="block text-sm font-medium text-stone-700">
                {t("Kata sandi", "Password")}
              </label>
              <Link href="/login/lupa" className="text-sm font-semibold text-emerald-800 hover:underline">
                {t("Lupa kata sandi?", "Forgot password?")}
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className={INPUT + " pr-12"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-stone-500 hover:text-emerald-700"
                aria-label={showPassword ? t("Sembunyikan kata sandi", "Hide password") : t("Tampilkan kata sandi", "Show password")}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {state.error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-semibold text-cream shadow-sm hover:bg-brand-hover disabled:opacity-60"
          >
            <LogIn className="h-5 w-5" aria-hidden="true" />
            {pending ? t("Masuk…", "Signing in…") : t("Masuk", "Sign in")}
          </button>
        </form>
      )}
    </div>
  );
}
