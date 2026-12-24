"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useT } from "@/components/lang-provider";

// A small "Ubah" pill next to a value that comes from Pengaturan (rent,
// guest fee, bank account…), so the owner can change it where they see it.
// The tap area is 44px tall; the pill inside stays small. `small`: only the
// pencil, for narrow cards. Owners only.
export function EditSettingLink({ href, what, className = "", small = false }: { href: string; what: string; className?: string; small?: boolean }) {
  const t = useT();
  return (
    <Link
      href={href}
      aria-label={t(`Ubah ${what} di Pengaturan`, `Change ${what} in Settings`)}
      className={"group inline-flex min-h-11 shrink-0 items-center justify-center " + (small ? "min-w-11 " : "") + className}
    >
      <span className={"inline-flex items-center gap-1 rounded-full bg-white text-xs font-semibold text-emerald-800 ring-1 ring-stone-200 group-hover:bg-emerald-50 group-hover:ring-emerald-200 " + (small ? "p-2" : "px-2.5 py-1")}>
        <Pencil className={small ? "h-3.5 w-3.5" : "h-3 w-3"} aria-hidden="true" />
        {!small && t("Ubah", "Change")}
      </span>
    </Link>
  );
}
