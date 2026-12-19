import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · Aqlan Residence" };

export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size="lg" />
          <span className="mt-4 h-0.5 w-10 rounded-full bg-gold-500" aria-hidden="true" />
          <p className="mt-4 text-sm text-stone-500">Manajemen kos · khusus pengelola</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-stone-400">
          Akun dibuat oleh pemilik. Tidak ada pendaftaran umum.
        </p>
      </div>
    </main>
  );
}
