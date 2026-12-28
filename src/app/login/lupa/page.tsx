import { Suspense } from "react";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { AuthShell } from "../shell";
import { ResetRequestForm } from "./form";

export const generateMetadata = () => titled("Lupa kata sandi", "Forgot password");

export default function ForgotPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [lang, { tautan }] = await Promise.all([getLang(), searchParams]);
  const t = makeT(lang);
  return (
    <AuthShell
      home
      lang={lang}
      title={t("Lupa kata sandi", "Forgot your password")}
      intro={t("Tulis email akun Anda. Kami kirim tautan untuk membuat kata sandi baru.", "Enter your account email. We'll send a link to set a new password.")}
      back={{ href: "/login", label: t("Kembali ke halaman masuk", "Back to sign in") }}
    >
      {tautan === "kedaluwarsa" && (
        <p role="alert" className="mb-4 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-700">
          {t("Tautan itu sudah dipakai atau kedaluwarsa. Minta tautan baru di bawah.", "That link was already used or has expired. Ask for a new one below.")}
        </p>
      )}
      <ResetRequestForm />
    </AuthShell>
  );
}
