"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Tags } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SaveButton } from "@/components/save-button";
import { inputClass } from "@/components/form-fields";
import { saveCategories, type CategoriesState } from "./categories-actions";

export type CategoryRow = { id: string; name: string; builtin: boolean; auto: boolean; hidden: boolean };

// Owner only: the expense categories used on Bill and in Laporan. Shown as a
// short row of chips; "Ubah" opens the editor (rename, hide, move up/down,
// add one). Built-ins can't be deleted, only hidden.
export function CategoriesForm({ categories }: { categories: CategoryRow[] }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveCategories, { ok: null, error: null } as CategoriesState);
  const [rows, setRows] = useState(categories);
  const [editing, setEditing] = useState(false);
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const set = (id: string, patch: Partial<CategoryRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const iconBtn = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30";

  return (
    <section id="s-categories" className="scroll-mt-6 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-other text-cat-other-ink">
          <Tags className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base">{t("Jenis pengeluaran", "Expense categories")}</h2>
          <p className="text-xs text-stone-600">{t("Dipakai di Bill dan Laporan.", "Used on Bill and in Reports.")}</p>
        </div>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
            <Pencil className="h-4 w-4" aria-hidden="true" /> {t("Ubah", "Edit")}
          </button>
        )}
      </div>
      {!editing && (
        <>
          <ul className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <li key={c.id} className={"rounded-full px-3 py-1 text-sm ring-1 " + (c.hidden ? "text-stone-400 line-through ring-stone-200" : "bg-stone-50 text-stone-800 ring-stone-200")}>
                {c.name}
              </li>
            ))}
          </ul>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        </>
      )}
      <form action={action} hidden={!editing} className="space-y-3">
        <p className="text-xs text-stone-600">{t("Ganti nama, urutkan dengan panah, atau sembunyikan yang tidak dipakai.", "Rename, reorder with the arrows, or hide the ones you don't use.")}</p>
        <ul className="grid gap-2 lg:grid-cols-2">
          {rows.map((r, i) => (
            <li key={r.id} className={"flex items-center gap-1.5 rounded-xl p-1.5 ring-1 " + (r.hidden ? "bg-stone-50 ring-stone-200 opacity-60" : "bg-white ring-stone-200")}>
              <input type="hidden" name="id" value={r.id} />
              {r.hidden && <input type="hidden" name="hidden" value={r.id} />}
              <input
                name="name"
                value={r.name}
                onChange={(e) => set(r.id, { name: e.target.value })}
                required
                minLength={2}
                maxLength={40}
                aria-label={t("Nama jenis", "Category name")}
                className={inputClass + " min-w-0 flex-1"}
              />
              {r.auto && <span className="hidden shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 sm:inline">{t("otomatis", "automatic")}</span>}
              <button type="button" onClick={() => set(r.id, { hidden: !r.hidden })} className={iconBtn}
                aria-label={r.hidden ? t(`Tampilkan ${r.name}`, `Show ${r.name}`) : t(`Sembunyikan ${r.name}`, `Hide ${r.name}`)}>
                {r.hidden ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={iconBtn} aria-label={t(`Naikkan ${r.name}`, `Move ${r.name} up`)}>
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className={iconBtn} aria-label={t(`Turunkan ${r.name}`, `Move ${r.name} down`)}>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <input name="new_name" maxLength={40} placeholder={t("+ Jenis baru, mis. PBB atau Sampah", "+ New category, e.g. Property tax")} aria-label={t("Jenis baru", "New category")} className={inputClass + " min-w-0 flex-1"} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          <button type="button" onClick={() => { setRows(categories); setEditing(false); }}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100">
            {t("Batal", "Cancel")}
          </button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
