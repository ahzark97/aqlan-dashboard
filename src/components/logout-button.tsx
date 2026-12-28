"use client";

import { useTransition, type ReactNode } from "react";
import { logout } from "@/app/login/actions";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";

// Log out, after a "sure?": it sits close to things tapped every day.
export function LogoutButton({ className, title, children }: { className: string; title?: string; children: ReactNode }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [busy, start] = useTransition();
  return (
    <form action={logout} onSubmit={(e) => { e.preventDefault(); ask({ title: t("Keluar dari Kozin?", "Log out of Kozin?"), body: t("Untuk masuk lagi, Anda perlu login di perangkat ini.", "You will need to sign in again on this device."), yes: t("Ya, keluar", "Yes, log out"), run: () => start(() => logout()) }); }}>
      <button type="submit" disabled={busy} title={title} aria-label={title} className={className}>{children}</button>
      {popup}
    </form>
  );
}
