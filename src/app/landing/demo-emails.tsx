"use client";

import { useState } from "react";
import { BellRing, ChevronDown, Mail } from "lucide-react";
import { inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { Select } from "@/components/select";
import { emailKinds } from "@/lib/email-kinds";

// "Emails to you", under the messages. What each email would say comes from the
// sample kos: mark a rent paid under Bills and it shows up in the recap.
export type DemoMail = { kind?: string; text: string }[]; // kind: the switch that turns this line off

export function DemoEmails({ morning, evening }: { morning: DemoMail; evening: DemoMail }) {
  const t = useT();
  const [off, setOff] = useState<string[]>([]);
  const [hours, setHours] = useState({ daily: 7, recap: 19 });
  const rows = emailKinds(t);
  const mails = [
    { id: "daily" as const, name: t("Email pagi", "Morning email"), lines: morning, none: t("Tidak ada yang harus diurus, jadi tidak dikirim.", "Nothing needs doing, so it isn't sent.") },
    { id: "recap" as const, name: t("Rekap malam", "Evening recap"), lines: evening, none: t("Belum ada yang baru, jadi tidak dikirim. Coba tandai satu sewa lunas di tab Tagihan.", "Nothing new yet, so it isn't sent. Try marking a rent paid in the Bills tab.") },
  ];
  return (
    <section className="slab space-y-3 rounded-2xl bg-white p-4">
      <div>
        <h3 className="flex items-center gap-2 font-display text-base font-bold"><Mail className="h-4 w-4 text-gold-600" aria-hidden="true" />{t("Email untuk Anda", "Emails to you")}</h3>
        <p className="text-sm text-stone-600">{t("Pagi untuk yang harus diurus, malam untuk yang terjadi hari ini.", "The morning for what needs doing, the evening for what happened.")}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {mails.map((m) => {
          const on = !off.includes(m.id);
          const lines = m.lines.filter((l) => !l.kind || !off.includes(l.kind));
          return (
            <div key={m.id} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{m.name}</p>
                <Select aria-label={t(`Jam ${m.name}`, `${m.name} time`)} value={hours[m.id]} onChange={(e) => setHours({ ...hours, [m.id]: Number(e.target.value) })} className={inputClass + " w-26! tabular-nums"}>
                  {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}.00</option>)}
                </Select>
              </div>
              <div aria-live="polite" className="mt-2 text-sm">
                {on && lines.length ? (
                  <ul className="space-y-1">{lines.map((l) => <li key={l.text} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />{l.text}</li>)}</ul>
                ) : (
                  <p className="text-stone-600">{on ? m.none : t("Dimatikan.", "Switched off.")}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <details className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 text-sm font-semibold">
          <BellRing className="h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t("Pilih email yang dikirim", "Choose which emails to get")}</span>
          <span className="text-xs font-normal text-stone-600">{t(`${rows.length - off.length} dari ${rows.length} aktif`, `${rows.length - off.length} of ${rows.length} on`)}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-stone-500 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="grid gap-x-4 px-3 pb-3 sm:grid-cols-2">
          {rows.map(([key, label, note]) => (
            <label key={key} className="flex min-h-11 items-center gap-3 py-1 text-sm leading-tight">
              <input type="checkbox" checked={!off.includes(key)} onChange={() => setOff(off.includes(key) ? off.filter((k) => k !== key) : [...off, key])} className="h-5 w-5 shrink-0 accent-emerald-700" />
              <span className="min-w-0">{label}<span className="block text-xs text-stone-600">{note}</span></span>
            </label>
          ))}
        </div>
      </details>
    </section>
  );
}
