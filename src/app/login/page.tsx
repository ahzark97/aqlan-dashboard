import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · Aqlan Residence" };

export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Kost Aqlan Kemayoran
          </p>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">Aqlan Residence</h1>
          <p className="mt-1 text-sm text-stone-500">Manajemen kos · khusus pengelola</p>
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
