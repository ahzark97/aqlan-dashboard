"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, Check, ChevronRight, ChevronsUpDown, House, Plus } from "lucide-react";
import { inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { Popup } from "@/components/popup";
import { MAX_PROPERTIES, PAGE_HEADER, type Place } from "@/lib/properties";
import { roleName } from "@/lib/staff-roles";
import { addProperty, openProperty } from "./property-actions";

// This tab says with every request which property it is showing, so what is
// saved here never lands in another one (lib/properties.ts).
let page: string | null = null;
function tell(value: string) {
  if (page === null) {
    const real = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url, location.href).origin !== location.origin) return real(input, init);
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      headers.set(PAGE_HEADER, page!);
      return real(input, { ...init, headers });
    };
  }
  page = value;
}
export function PageProperty({ id, house }: { id: string; house: boolean }) {
  // While drawing, not in an effect: the first request after this must have it.
  if (typeof window !== "undefined") tell(`${id}:${house ? 1 : 0}`);
  return null;
}

export function PropertySwitch({ places, here, mayAdd }: { places: Place[]; here: string; mayAdd: boolean }) {
  const t = useT();
  const router = useRouter(), path = usePathname(), asked = useSearchParams().has("properti"); // ?properti: from a tip
  const [tapped, setTapped] = useState(false);
  const [adding, setAdding] = useState(false);
  const [going, setGoing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const close = () => { setTapped(false); setAdding(false); setError(null); if (asked) router.replace(path); };
  // A whole new page afterwards: nothing of the other property stays behind.
  const go = (key: string, run: () => Promise<string | null>, to: string) => {
    setGoing(key); setError(null);
    start(async () => {
      const wrong = await run().catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again."));
      if (wrong) { setError(wrong); setGoing(null); } else await new Promise(() => location.assign(to));
    });
  };
  return (
    <>
      <button type="button" onClick={() => setTapped(true)} aria-haspopup="dialog" aria-label={t("Ganti properti", "Switch property")} title={t("Ganti properti", "Switch property")}
        className="key key-plain key-small grid h-11 w-11 place-items-center rounded-xl"><ChevronsUpDown className="h-4 w-4" aria-hidden="true" /></button>
      {(tapped || asked) && (
        <Popup title={t("Properti Anda", "Your properties")} icon={Building2} onClose={close}>
          <ul className="grid gap-1.5">
            {places.map((p) => {
              const on = p.id === here, Icon = p.category === "kontrakan" ? House : Building2;
              return (
                <li key={p.id}>
                  <button type="button" disabled={busy} aria-current={on ? "true" : undefined} data-safe={on ? "" : undefined} onClick={() => (on ? close() : go(p.id, () => openProperty(p.id), "/"))}
                    className={"key key-small flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left " + (on ? "key-on key-down" : "key-plain")}>
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                    <span className="shrink-0 text-xs font-normal">{p.category === "kontrakan" ? "Kontrakan" : "Kos"}{p.role === "staff" && `, ${t(...roleName(p.staff_role))}`}{p.open === false && t(", lihat saja", ", view only")}</span>
                    {going === p.id ? <span className="text-xs">{t("Membuka…", "Opening…")}</span> : on ? <Check className="h-4 w-4 shrink-0" aria-label={t("Sedang dibuka", "Open now")} /> : <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {mayAdd && !adding && (
            <button type="button" disabled={busy} onClick={() => setAdding(true)} className="key key-soft key-small inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold">
              <Plus className="h-4 w-4" aria-hidden="true" />{t("Tambah properti", "Add a property")}
            </button>
          )}
          {mayAdd && adding && (
            <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name")); go("new", () => addProperty(name), "/setup"); }}>
              <label htmlFor="property-name" className="block text-sm font-medium text-stone-700">{t("Nama kos atau kontrakan", "Name of the kos or rental houses")}</label>
              <div className="flex gap-2">
                <input id="property-name" name="name" required minLength={2} maxLength={60} autoFocus autoComplete="off" placeholder={t("mis. Kos Mawar", "e.g. Kos Mawar")} className={inputClass} />
                <button type="submit" disabled={busy} className="key key-teal key-small min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold">{going === "new" ? t("Membuat…", "Adding…") : t("Buat", "Add")}</button>
              </div>
              <p className="text-xs text-stone-600">{t("Setelah ini Anda memilih jenisnya dan mengisi kamar serta harganya.", "Next you choose the kind and fill in the rooms and prices.")}</p>
            </form>
          )}
          {places.length > 1 && <p className="text-xs text-stone-600">{t(`${places.length} dari ${MAX_PROPERTIES} properti. Data, harga, dan staf tiap properti terpisah.`, `${places.length} of ${MAX_PROPERTIES} properties. Each keeps its own data, prices and staff.`)}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </Popup>
      )}
    </>
  );
}
