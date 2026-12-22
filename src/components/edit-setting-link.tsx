"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useT } from "@/components/lang-provider";

// A small "Ubah" pill next to a value that comes from Pengaturan (rent,
// guest fee, bank account…), so the owner can change it where they see it.
// The tap area is 44px tall; the pill inside stays small. Owners only.
export function EditSettingLink({ href, what, className = "" }: { href: string; what: string; className?: string }) {
  const t = useT();
  return (
    <Link
      href={href}
      aria-label={t(`Ubah ${what} di Pengaturan`, `Change ${what} in Settings`)}
      className={"group inline-flex min-h-11 shrink-0 items-center " + className}
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-stone-200 group-hover:bg-emerald-50 group-hover:ring-emerald-200">
        <Pencil className="h-3 w-3" aria-hidden="true" />
        {t("Ubah", "Change")}
      </span>
    </Link>
  );
}
