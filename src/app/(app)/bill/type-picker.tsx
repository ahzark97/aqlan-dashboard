"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { TypeIcon } from "@/components/type-icon";
import { inputClass } from "@/components/form-fields";

export type CategoryOption = { id: string; label: string; builtin: string | null };
// Types to choose from, plus ready-made names that aren't in the list yet.
export type Types = { options: CategoryOption[]; ideas: string[] };

const cell = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-1.5 py-1 text-left text-sm font-medium transition-colors ";

// The cost type, as a dropdown of icons. A new type is written in the same
// place and made when the cost is saved. current: the type a saved bill has.
export function TypePicker({ id, types, current, error }: { id: string; types: Types; current?: CategoryOption; error?: string | null }) {
  const t = useT();
  const options = current && !types.options.some((o) => o.id === current.id) ? [current, ...types.options] : types.options;
  const [picked, setPicked] = useState<CategoryOption | undefined>(current ?? options.find((o) => o.builtin === "lainnya") ?? options[0]);
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // On a computer it hangs from the field (above it when there's no room
  // below); on a phone it is a sheet at the bottom of the screen.
  function place() {
    const p = panel.current, b = button.current?.getBoundingClientRect();
    if (!p || !b) return;
    if (window.innerWidth < 640) {
      Object.assign(p.style, { left: "0.75rem", right: "0.75rem", width: "auto", top: "auto", bottom: "0.75rem" });
      return;
    }
    const width = Math.max(b.width, 400), below = window.innerHeight - b.bottom > p.offsetHeight + 16 || b.top < p.offsetHeight + 16;
    Object.assign(p.style, {
      left: `${Math.min(b.left, window.innerWidth - width - 16)}px`,
      right: "auto",
      width: `${width}px`,
      top: below ? `${Math.min(b.bottom + 6, window.innerHeight - p.offsetHeight - 8)}px` : "auto",
      bottom: below ? "auto" : `${window.innerHeight - b.top + 6}px`,
    });
  }
  // It stays with the field while the page scrolls or the window changes.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [open]);
  function choose(o: CategoryOption) {
    setPicked(o);
    panel.current?.hidePopover();
    button.current?.focus();
  }
  const own = name.replace(/\s+/g, " ").trim();
  const addOwn = () => {
    if (own.length < 2) return;
    // The same name twice is the same type.
    choose(options.find((o) => o.label.toLowerCase() === own.toLowerCase()) ?? { id: `new:${own}`, label: own, builtin: null });
    setName("");
  };

  return (
    <div className="space-y-1.5">
      <span id={`${id}-label`} className="block text-sm font-medium text-stone-800">{t("Jenis (untuk laporan)", "Type (for the reports)")}</span>
      <input type="hidden" name="category_id" value={picked?.id ?? ""} />
      <button
        ref={button} id={id} type="button" popoverTarget={`${id}-panel`} aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${id}-label ${id}-value`}
        className={inputClass + " flex items-center gap-2.5 !py-1.5 text-left"}
      >
        {picked && <TypeIcon label={picked.label} builtin={picked.builtin} />}
        <span id={`${id}-value`} className="min-w-0 flex-1 truncate">{picked?.label}</span>
        {picked?.id.startsWith("new:") && <span className="shrink-0 rounded-full bg-gold-50 px-2 py-0.5 text-xs font-semibold text-gold-700 ring-1 ring-gold-100">{t("Baru", "New")}</span>}
        <ChevronDown aria-hidden="true" className={"h-4 w-4 shrink-0 text-stone-500 transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div
        ref={panel} id={`${id}-panel`} popover="auto" role="dialog" aria-labelledby={`${id}-label`}
        onToggle={(e) => { setOpen(e.newState === "open"); if (e.newState === "open") place(); }}
        className="fixed inset-auto m-0 rounded-2xl bg-white p-2.5 text-stone-900 shadow-2xl ring-1 ring-stone-200 backdrop:bg-black/30 sm:backdrop:bg-transparent"
      >
        <div className="grid grid-cols-2 gap-1">
          {options.map((o) => {
            const on = o.id === picked?.id;
            return (
              <button key={o.id} type="button" aria-pressed={on} onClick={() => choose(o)} className={cell + (on ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "hover:bg-stone-100")}>
                <TypeIcon label={o.label} builtin={o.builtin} />
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {on && <Check aria-hidden="true" className="mr-1 h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
        {types.ideas.length > 0 && (
          <div className="mt-2 border-t border-stone-100 pt-2">
            <p className="px-1.5 pb-1 text-xs text-stone-600">{t("Tambah yang sering dipakai", "Add a common one")}</p>
            <div className="flex flex-wrap gap-1.5">
              {types.ideas.map((n) => (
                <button key={n} type="button" onClick={() => choose({ id: `new:${n}`, label: n, builtin: null })} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-stone-300 px-2.5 text-xs font-semibold text-stone-700 hover:border-emerald-600 hover:text-emerald-800">
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-2 flex items-center gap-2 border-t border-stone-100 pt-2.5">
          {own && <TypeIcon label={own} builtin={null} />}
          <input
            id={`${id}-new`} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label={t("Tulis jenis sendiri", "Write your own type")} placeholder={t("Tulis jenis sendiri", "Write your own type")}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwn(); } }}
            className={inputClass + " min-w-0 flex-1"}
          />
          <button type="button" onClick={addOwn} disabled={own.length < 2} className="key key-teal key-small min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold disabled:opacity-50">{t("Pakai", "Use")}</button>
        </div>
      </div>
    </div>
  );
}
