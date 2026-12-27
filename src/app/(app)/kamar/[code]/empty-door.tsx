"use client";

import { useState } from "react";
import Link from "next/link";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import css from "./empty-door.module.css";

// An empty room: knock on its door to move someone in. The door swings open
// while the form loads, so it never makes anyone wait.
export function EmptyDoor({ code }: { code: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Link href={`/kamar/${code}/penghuni-baru`} onClick={(e) => !e.metaKey && !e.ctrlKey && !e.shiftKey && setOpen(true)} className={`${css.door} ${open ? css.open : ""} flex flex-col items-center gap-5 rounded-2xl p-3 sm:flex-row sm:gap-7`}>
      <span aria-hidden="true" className={css.frame}>
        <Pic name="key" className={css.inside} />
        <span className={css.leaf}><span className="font-display text-xl font-bold">{code}</span></span>
      </span>
      <span className="text-center sm:text-left">
        <span className="block font-display text-lg font-bold text-stone-900">{t("Kosong dan siap disewakan", "Empty and ready to rent")}</span>
        <span className="mt-1 block text-sm text-stone-600">{t("Ketuk pintunya kalau sudah ada yang mau masuk.", "Knock on the door when someone wants to move in.")}</span>
        <span className="key key-teal key-small mt-4 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold">{t("Tambah penghuni", "Add tenant")}</span>
      </span>
    </Link>
  );
}
