"use client";

import { useState, useTransition } from "react";
import { CalendarDays } from "lucide-react";
import { MoneyInput } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import type { DayRent } from "@/lib/day-rent";
import { saveDayRent } from "./actions";

// Owner only: rooms by the day for people who aren't tenants. Off until
// switched on, and switching on says what to check first.
export function DayRentForm({ rule }: { rule: DayRent }) {
  const t = useT();
  const [on, setOn] = useState(rule.on);
  const [said, setSaid] = useState<{ ok?: string; error?: string | null }>({});
  const [busy, start] = useTransition();
  const [ask, popup] = useAsk();
  const save = (next: boolean, form: FormData) => start(async () => {
    const error = await saveDayRent(next, form).catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again."));
    setSaid(error ? { error } : { ok: next ? t("Tersimpan. Catat tamunya dari halaman kamar yang kosong.", "Saved. Record guests from an empty room's page.") : t("Sewa harian dimatikan.", "Day rent is switched off.") });
    if (!error) setOn(next);
  });
  const submit = (form: HTMLFormElement, next: boolean) => {
    const data = new FormData(form);
    if (!next || on) return save(next, data);
    ask({
      title: t("Terima tamu harian dari umum?", "Take day guests from the public?"),
      body: t("Menerima tamu harian bisa dianggap usaha penginapan, dengan izin dan pajak daerah yang berbeda dari kos bulanan. Aturannya beda di tiap daerah, jadi tanyakan dulu ke pemerintah daerah Anda. Kozin hanya membantu mencatat.", "Taking guests by the day can count as a lodging business, with other permits and local tax than a monthly kos. The rules differ by area, so ask your local government first. Kozin only helps you keep the records."),
      yes: t("Sudah saya cek, nyalakan", "I've checked, switch on"), danger: false, run: () => save(true, data),
    });
  };
  return (
    <section id="s-day-rent" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-pay text-cat-pay-ink"><CalendarDays className="h-4 w-4" aria-hidden="true" /></span>
        <div><h2 className="text-lg">{t("Sewa harian untuk umum", "Rooms by the day for the public")}</h2>
          <p className="text-xs text-stone-600">{on ? t("Nyala. Hanya kamar kosong, dibayar di depan.", "On. Empty rooms only, paid up front.") : t("Mati. Untuk mengisi kamar kosong dengan tamu harian.", "Off. Fills empty rooms with guests by the day.")}</p></div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget, true); }} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-stone-800" htmlFor="day-one">{t("1 orang, per hari", "1 person, per day")}<div className="mt-1"><MoneyInput id="day-one" name="one" defaultValue={rule.one ?? undefined} required={false} /></div></label>
          <label className="block text-sm font-semibold text-stone-800" htmlFor="day-two">{t("2 orang, per hari", "2 people, per day")}<div className="mt-1"><MoneyInput id="day-two" name="two" defaultValue={rule.two ?? undefined} required={false} placeholder={t("kosong = tidak diterima", "empty = not offered")} /></div></label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{busy ? t("Menyimpan…", "Saving…") : on ? t("Simpan harga", "Save prices") : t("Nyalakan", "Switch on")}</button>
          {on && <button type="button" disabled={busy} onClick={(e) => submit(e.currentTarget.form!, false)} className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Matikan", "Switch off")}</button>}
          {said.ok && <p role="status" className="text-sm text-emerald-800">{said.ok}</p>}
          {said.error && <p role="alert" className="text-sm text-red-700">{said.error}</p>}
        </div>
      </form>
      {popup}
    </section>
  );
}
