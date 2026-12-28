"use client";

import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "@/components/lang-provider";

// The one dropdown of the app. Use it like <select>, with <option> and
// <optgroup> inside. The real <select> stays underneath and holds the value,
// so forms, required checks and onChange work as before; the owner sees a
// Kozin button and list. Computer: it hangs from the field. Phone: a sheet at
// the bottom of the screen.

type Option = { value: string; label: string; disabled: boolean; group: string | null };
const MANY = 14; // more than this gets a search box

const text = (node: ReactNode): string => Children.toArray(node).map((n) => (typeof n === "string" || typeof n === "number" ? String(n) : isValidElement(n) ? text((n.props as { children?: ReactNode }).children) : "")).join("");

function read(node: ReactNode, group: string | null = null): Option[] {
  return Children.toArray(node).flatMap((n) => {
    if (!isValidElement(n)) return [];
    const p = (n as ReactElement<{ value?: string | number; label?: string; disabled?: boolean; children?: ReactNode }>).props;
    if (n.type === "option") {
      const label = text(p.children).trim();
      return [{ value: String(p.value ?? label), label, disabled: Boolean(p.disabled), group }];
    }
    return read(p.children, n.type === "optgroup" ? (p.label ?? null) : group);
  });
}

const smallScreen = () => window.innerWidth < 640;

export function Select({ id, className = "", wrap = "", children, value, defaultValue, disabled, "aria-label": label, "aria-invalid": invalid, "aria-describedby": describedBy, ...rest }: Omit<ComponentProps<"select">, "ref" | "multiple" | "size"> & { wrap?: string }) {
  const t = useT();
  const own = useId();
  const buttonId = id ?? own;
  const options = read(children);
  const [kept, setKept] = useState(String(defaultValue ?? options.find((o) => !o.disabled)?.value ?? ""));
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const native = useRef<HTMLSelectElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ word: "", at: 0 });

  const now = value === undefined ? kept : String(value);
  const picked = options.find((o) => o.value === now) ?? options[0];
  const list = options.filter((o) => !(o.disabled && o.value === ""));
  const short = list.length > 6 && list.every((o) => o.label.length <= 6 && !o.group);
  const search = !short && list.length > MANY;
  const q = find.trim().toLowerCase();
  const shown = q ? list.filter((o) => `${o.label} ${o.group ?? ""}`.toLowerCase().includes(q)) : list;

  // The form was cleared, or the options changed: show what the field really holds.
  useEffect(() => {
    const form = native.current?.form;
    const sync = () => setTimeout(() => native.current && setKept(native.current.value));
    form?.addEventListener("reset", sync);
    return () => form?.removeEventListener("reset", sync);
  }, []);
  const values = options.map((o) => o.value).join("\n");
  useEffect(() => {
    if (native.current) setKept(native.current.value);
  }, [values]);

  function place() {
    const p = panel.current, b = button.current?.getBoundingClientRect();
    if (!p || !b) return;
    if (smallScreen()) {
      Object.assign(p.style, { left: "0.75rem", right: "0.75rem", width: "auto", top: "auto", bottom: "0.75rem", maxHeight: "70dvh" });
      return;
    }
    const width = Math.min(Math.max(b.width, short ? 272 : 232), window.innerWidth - 32);
    const under = window.innerHeight - b.bottom - 14, over = b.top - 14;
    const below = under >= Math.min(p.scrollHeight, 320) || under >= over;
    Object.assign(p.style, {
      left: `${Math.max(16, Math.min(b.left, window.innerWidth - width - 16))}px`,
      right: "auto",
      width: `${width}px`,
      maxHeight: `${Math.max(160, Math.min(384, below ? under : over))}px`,
      top: below ? `${b.bottom + 6}px` : "auto",
      bottom: below ? "auto" : `${window.innerHeight - b.top + 6}px`,
    });
  }
  // It stays with the field while the page scrolls, and starts at the chosen one.
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const chosen = panel.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? panel.current?.querySelector<HTMLElement>('[role="option"]');
    chosen?.scrollIntoView({ block: "nearest" });
    const box = panel.current?.querySelector("input");
    (box && !smallScreen() ? box : chosen)?.focus({ preventScroll: true });
    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place() only reads refs and the window
  }, [open]);

  function choose(o: Option) {
    const el = native.current;
    panel.current?.hidePopover();
    button.current?.focus({ preventScroll: true });
    if (!el || o.value === now) return;
    el.value = o.value;
    setKept(o.value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function keys(e: KeyboardEvent<HTMLDivElement>) {
    const all = [...(panel.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const inBox = (e.target as HTMLElement).tagName === "INPUT";
    const step = { ArrowDown: short ? 4 : 1, ArrowUp: short ? -4 : -1, ...(short ? { ArrowRight: 1, ArrowLeft: -1 } : {}) }[e.key as string];
    let to = -1;
    if (step) to = at < 0 ? 0 : Math.max(0, Math.min(all.length - 1, at + step));
    else if (e.key === "Home" && !inBox) to = 0;
    else if (e.key === "End" && !inBox) to = all.length - 1;
    else if (e.key === "Tab") return panel.current?.hidePopover();
    else if (e.key === "Enter" && inBox) {
      e.preventDefault(); // or it would send the form
      if (q && all.length) all[0].click();
      return;
    } else if (!inBox && e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      typed.current = { word: (e.timeStamp - typed.current.at < 700 ? typed.current.word : "") + e.key.toLowerCase(), at: e.timeStamp };
      to = all.findIndex((b) => b.textContent?.trim().toLowerCase().startsWith(typed.current.word));
    } else return;
    e.preventDefault();
    all[to]?.focus();
  }

  return (
    <div className={"relative " + wrap}>
      <select {...rest} ref={native} value={value} defaultValue={defaultValue} disabled={disabled} tabIndex={-1} aria-hidden="true"
        onFocus={() => button.current?.focus()} className="pointer-events-none absolute inset-0 h-full w-full opacity-0">
        {children}
      </select>
      <button
        ref={button} id={buttonId} type="button" role="combobox" aria-controls={`${own}-panel`} disabled={disabled} popoverTarget={`${own}-panel`}
        aria-haspopup="listbox" aria-expanded={open} aria-invalid={invalid} aria-describedby={describedBy}
        aria-label={label ? `${label}: ${picked?.label ?? ""}` : undefined}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          panel.current?.showPopover();
        }}
        className={"flex items-center gap-2 text-left disabled:cursor-default disabled:bg-stone-100 disabled:text-stone-500 enabled:hover:border-emerald-600 aria-expanded:border-emerald-600 aria-expanded:ring-4 aria-expanded:ring-emerald-600/10 " + className}
      >
        <span className={"min-w-0 flex-1 truncate " + (picked?.value === "" ? "text-stone-600" : "")}>{picked?.label}</span>
        <span aria-hidden="true" className="-mr-1 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-stone-100 text-stone-700">
          <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
        </span>
      </button>
      <div
        ref={panel} id={`${own}-panel`} popover="auto" onKeyDown={keys}
        onToggle={(e) => { setOpen(e.newState === "open"); setFind(""); }}
        className="no-scrollbar fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 text-stone-900 shadow-2xl ring-1 ring-stone-200 backdrop:bg-black/40 sm:backdrop:bg-transparent"
      >
        {open && (
          <>
            {search && (
              <div className="sticky -top-1.5 z-10 -mx-1.5 -mt-1.5 mb-1 border-b border-stone-200 bg-white p-2">
                <Search aria-hidden="true" className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <input type="search" value={find} onChange={(e) => { e.stopPropagation(); setFind(e.target.value); }} aria-label={t("Cari pilihan", "Search the options")} placeholder={t("Cari…", "Search…")}
                  className="block min-h-11 w-full rounded-xl bg-stone-50 pl-10 pr-3 text-base text-stone-900 outline-none ring-1 ring-stone-200 focus:ring-2 focus:ring-emerald-600" />
              </div>
            )}
            <div role="listbox" aria-label={label ?? t("Pilihan", "Options")} className={short ? "grid grid-cols-4 gap-1" : "space-y-0.5"}>
              {shown.map((o, i) => {
                const on = o.value === now;
                return [
                  o.group && o.group !== shown[i - 1]?.group ? <p key={`g-${o.group}`} role="presentation" className="px-3 pb-1 pt-3 text-xs font-semibold text-stone-600">{o.group}</p> : null,
                  <button key={`${o.value}-${i}`} type="button" role="option" aria-selected={on} tabIndex={-1} disabled={o.disabled} onClick={() => choose(o)}
                    className={"flex min-h-11 w-full items-center gap-2 rounded-xl text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 disabled:text-stone-400 " + (short ? "justify-center px-1 tabular-nums " : "px-3 py-2 text-left ") + (on ? "bg-brand font-semibold text-cream" : "text-stone-900")}>
                    <span className={short ? "" : "min-w-0 flex-1"}>{o.label}</span>
                    {on && !short && <Check aria-hidden="true" className="h-4 w-4 shrink-0" />}
                  </button>,
                ];
              })}
              {!shown.length && <p className="px-3 py-4 text-sm text-stone-600">{t("Tidak ada yang cocok.", "Nothing matches.")}</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
