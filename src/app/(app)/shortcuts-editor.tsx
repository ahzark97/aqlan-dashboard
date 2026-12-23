"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, SlidersHorizontal, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SHORTCUT_MAX } from "@/lib/shortcuts";
import { saveShortcuts } from "./shortcuts-actions";

// Choose and order your own dashboard shortcuts: up/down buttons (no drag, so
// it works the same on a phone). Saved for this account only.
export function ShortcutsEditor({ items, current }: { items: { key: string; label: string }[]; current: string[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const label = (k: string) => items.find((i) => i.key === k)?.label ?? k;
  const move = (i: number, d: -1 | 1) =>
    setPicks((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const save = (keys: string[]) =>
    start(async () => {
      const res = await saveShortcuts(keys);
      if (res.ok) {
        setOpen(false);
        router.refresh();
      }
      setError(res.error);
    });
  const btn = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30";

  if (!open) {
    return (
      <button type="button" onClick={() => { setPicks(current); setOpen(true); }}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {t("Atur", "Customize")}
      </button>
    );
  }
  return (
    <div className="mt-2 w-full space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <p className="text-sm text-stone-600">
        {t(`Pilih sampai ${SHORTCUT_MAX}, urutkan dengan panah. Hanya untuk akun Anda.`, `Pick up to ${SHORTCUT_MAX} and order them with the arrows. Just for your account.`)}
      </p>
      <ol className="space-y-1.5">
        {picks.map((k, i) => (
          <li key={k} className="flex items-center gap-1 rounded-xl bg-stone-50 py-1 pl-3 pr-1">
            <span className="w-5 text-sm tabular-nums text-stone-500">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900">{label(k)}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={btn} aria-label={t(`Naikkan ${label(k)}`, `Move ${label(k)} up`)}>
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === picks.length - 1} className={btn} aria-label={t(`Turunkan ${label(k)}`, `Move ${label(k)} down`)}>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setPicks((p) => p.filter((x) => x !== k))} className={btn + " hover:text-red-700"} aria-label={t(`Buang ${label(k)}`, `Remove ${label(k)}`)}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      {items.some((i) => !picks.includes(i.key)) && (
        <div className="flex flex-wrap gap-1.5">
          {items.filter((i) => !picks.includes(i.key)).map((i) => (
            <button key={i.key} type="button" disabled={picks.length >= SHORTCUT_MAX} onClick={() => setPicks((p) => [...p, i.key])}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-3 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-40">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {i.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending || picks.length === 0} onClick={() => save(picks)}
          className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" disabled={pending} onClick={() => save([])} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
          {t("Pakai bawaan", "Use the defaults")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg px-3 text-sm text-stone-600 hover:bg-stone-100">
          {t("Batal", "Cancel")}
        </button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}
