"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useIsOwner, useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

// Signed up, not let in yet (docs/SIGNUP-HOLD-SPEC.md): setting up, inviting
// staff and the account page work; every other page shows this instead.
const OPEN = ["/setup", "/akun"];
export function WaitGate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const t = useT();
  if (!OPEN.some((p) => path === p || path.startsWith(p + "/"))) return <WaitingCard />;
  return (
    <>
      <p role="status" className="mb-6 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">
        {t("Anda di daftar tunggu. Siapkan semuanya dulu; kami kabari lewat email saat akses dibuka.", "You're on the waitlist. Set everything up first; we'll email you when access opens.")}
      </p>
      {children}
    </>
  );
}

function WaitingCard() {
  const t = useT();
  const owner = useIsOwner();
  return (
    <section className="slab mx-auto max-w-lg rounded-3xl bg-white p-6 text-center sm:p-8">
      <Pic name="door" className="mx-auto h-24 w-24" />
      <h1 className="mt-4 text-2xl sm:text-3xl">{t("Anda di daftar tunggu", "You're on the waitlist")}</h1>
      <p className="mt-3 text-stone-600">
        {owner
          ? t("Akses dibuka bertahap. Kami kabari lewat email begitu giliran Anda. Belum ada yang perlu dibayar, dan masa coba baru dihitung sejak akses dibuka.", "We open access step by step and email you when it's your turn. There's nothing to pay yet, and a trial only starts counting once you're in.")
          : t("Akun Anda sudah terhubung. Halaman ini terbuka begitu pemiliknya mendapat akses.", "Your account is connected. These pages open as soon as the owner gets access.")}
      </p>
      {owner && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/setup" className="key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">{t("Lanjutkan setup", "Continue setting up")}</Link>
          <Link href="/setup/staf" className="key key-plain key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">{t("Undang staf", "Invite staff")}</Link>
        </div>
      )}
    </section>
  );
}
