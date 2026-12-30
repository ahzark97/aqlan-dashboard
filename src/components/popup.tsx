"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { TriangleAlert, type LucideIcon } from "lucide-react";
import { useT } from "@/components/lang-provider";

// "Are you sure?" in the middle of the screen. Every step that deletes
// something, takes access away or changes who gets in asks with this.
// Esc or a tap outside is always "no".
// icon: something other than a warning, for a popup that only tells.
export function Popup({ title, icon: Icon = TriangleAlert, children, onClose }: { title: string; icon?: LucideIcon; children: ReactNode; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    box.current?.showModal();
    // The safe choice has the focus, so a stray Enter changes nothing.
    box.current?.querySelector<HTMLElement>("[data-safe]")?.focus();
  }, []);
  return (
    <dialog ref={box} role="alertdialog" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md whitespace-normal rounded-3xl bg-white p-0 text-left text-base font-normal text-stone-900 shadow-2xl backdrop:bg-black/60 motion-safe:animate-[pop-in_160ms_ease-out]">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700 ring-1 ring-gold-200"><Icon className="h-5 w-5" /></span>
          <p className="min-w-0 flex-1 self-center font-display text-lg font-bold leading-snug">{title}</p>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export const popupYes = "key key-red key-small min-h-11 rounded-xl px-5 text-sm font-semibold";
export const popupNo = "key key-plain key-small min-h-11 rounded-xl px-5 text-sm font-semibold";

type Ask = { title: string; body?: ReactNode; yes: string; danger?: boolean; run: () => void };

// const [ask, popup] = useAsk(); then ask({ title, body, yes, run }) and {popup} in the page.
export function useAsk(): [(a: Ask) => void, ReactNode] {
  const t = useT();
  const [a, ask] = useState<Ask | null>(null);
  return [ask, a && (
    <Popup title={a.title} onClose={() => ask(null)}>
      {a.body && <div className="text-sm leading-relaxed text-stone-700">{a.body}</div>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" data-safe onClick={() => ask(null)} className={popupNo}>{t("Batal", "Cancel")}</button>
        <button type="button" onClick={() => { ask(null); a.run(); }} className={a.danger === false ? popupYes.replace("key-red", "key-teal") : popupYes}>{a.yes}</button>
      </div>
    </Popup>
  )];
}
