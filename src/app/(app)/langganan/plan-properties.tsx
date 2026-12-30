"use client";

import { useState, useTransition } from "react";
import { Building2, House } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import type { Place } from "@/lib/properties";
import { makeMain } from "./actions";

// Which properties this subscription runs. Juragan: all of them. Any other plan:
// the main one, and the owner chooses which that is.
export function PlanProperties({ places, main, all }: { places: Place[]; main: string; all: boolean }) {
  const t = useT();
  const [ask, popup] = useAsk();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const now = places.find((p) => p.id === main)?.name ?? "";
  const choose = (p: Place) => ask({
    title: t(`Lanjut dengan ${p.name}?`, `Go on with ${p.name}?`),
    body: t(`${p.name} bisa diubah lagi, dan ${now} jadi hanya bisa dilihat. Pilihan ini baru bisa diganti lagi setelah 30 hari.`, `${p.name} can be changed again, and ${now} becomes view only. You can choose again after 30 days.`),
    yes: t("Ya, pilih ini", "Yes, choose this one"), danger: false,
    run: () => { setError(null); start(async () => setError(await makeMain(p.id).catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again.")))); },
  });
  return (
    <section id="properti" aria-labelledby="properti-judul" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5 sm:p-6">
      <h2 id="properti-judul" className="text-base">{t("Properti dalam paket ini", "Properties in this plan")}</h2>
      <ul className="divide-y divide-stone-100">
        {places.map((p) => {
          const Icon = p.category === "kontrakan" ? House : Building2;
          return (
            <li key={p.id} className="flex min-h-12 items-center gap-3 py-1.5 text-sm">
              <Icon className="h-5 w-5 shrink-0 text-stone-500" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-stone-900">{p.name}</span>
                {p.open === false && <span className="block text-stone-600">{t("Lihat saja", "View only")}</span>}
              </span>
              {p.open !== false && <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">{t("Aktif", "Active")}</span>}
              {!all && p.id !== main && <button type="button" disabled={busy} onClick={() => choose(p)} className="key key-plain key-small min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold">{t("Pilih", "Choose")}</button>}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-stone-600">
        {all
          ? t("Satu pembayaran untuk semuanya. Kalau paketnya habis, semua data tetap bisa dilihat.", "One payment for all of them. If the plan ends, you can still see all the data.")
          : t("Paket ini untuk satu properti. Yang lain tetap tersimpan dan terbuka lagi dengan Juragan.", "This plan holds one property. The others are kept, and open again with Juragan.")}
      </p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {popup}
    </section>
  );
}
