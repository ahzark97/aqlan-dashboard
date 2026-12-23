"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/lang-provider";

// The Save button for the smaller settings forms: "Menyimpan…" while saving,
// then "Tersimpan ✓" for two seconds after each successful save.
const ids = new WeakMap<object, number>();
let next = 0;
function idOf(o: object): number {
  if (!ids.has(o)) ids.set(o, ++next);
  return ids.get(o)!;
}

export function SaveButton({ pending, state }: { pending: boolean; state: { ok: unknown } }) {
  const t = useT();
  return (
    <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
      {pending ? t("Menyimpan…", "Saving…") : state.ok ? <SavedLabel key={idOf(state)} /> : t("Simpan", "Save")}
    </button>
  );
}

function SavedLabel() {
  const t = useT();
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDone(true), 2000);
    return () => clearTimeout(id);
  }, []);
  return <>{done ? t("Simpan", "Save") : t("Tersimpan ✓", "Saved ✓")}</>;
}
