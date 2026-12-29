"use client";

import { useActionState, useState } from "react";
import { useLang, useT } from "@/components/lang-provider";
import { PLANS } from "@/lib/site";
import { createKos, type StartState } from "./actions";
import { useDraft } from "@/lib/start-draft";
import { keepOnError } from "@/lib/submit";

const INPUT =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";

// Name, kos name, and how to start: a Pro trial or Free.
export function StartForm() {
  const [state, action, pending] = useActionState<StartState, FormData>(createKos, { error: null });
  const draft = useDraft(); // what they typed in a free tool before signing up
  const [typedName, setName] = useState<string | null>(null);
  const [typedKos, setKos] = useState<string | null>(null);
  const name = typedName ?? draft.owner ?? "", kos = typedKos ?? draft.kos ?? "";
  const [plan, setPlan] = useState<"pro" | "free">("pro");
  const t = useT();
  const lang = useLang();
  const days = PLANS.find((p) => p.id === "pro")?.trialDays ?? 14;
  const limits = (id: "pro" | "free") => {
    const p = PLANS.find((x) => x.id === id);
    return (lang === "en" ? p?.limitsEn : p?.limitsId) ?? "";
  };
  const choices = [
    { id: "pro" as const, title: t(`Coba Pro ${days} hari`, `Try Pro for ${days} days`), after: t("Dihitung sejak akses dibuka. Setelah itu pilih bayar atau pindah ke Free.", "Counted from the day access opens. After that, pay or move to Free.") },
    { id: "free" as const, title: t("Mulai dengan Free", "Start with Free"), after: t("Gratis seterusnya. Bisa naik paket kapan saja.", "Free for good. Upgrade any time.") },
  ];

  return (
    <form action={action} onSubmit={keepOnError(action)} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="st-nama" className="block text-sm font-medium text-stone-700">{t("Nama Anda", "Your name")}</label>
        <input id="st-nama" name="nama" autoComplete="name" maxLength={60} required value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="st-kos" className="block text-sm font-medium text-stone-700">{t("Nama kos atau kontrakan", "Name of your kos or rental")}</label>
        <input id="st-kos" name="kos" maxLength={60} required value={kos} onChange={(e) => setKos(e.target.value)} placeholder={t("Contoh: Kost Melati, Kontrakan Mawar", "e.g. Kost Melati, Kontrakan Mawar")} className={INPUT} />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium text-stone-700">{t("Mulai dengan", "Start with")}</legend>
        {choices.map((c) => (
          <label
            key={c.id}
            className={"flex cursor-pointer gap-3 rounded-xl p-3.5 ring-inset has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 " + (plan === c.id ? "bg-emerald-50 ring-2 ring-emerald-700" : "bg-white ring-1 ring-stone-300 hover:ring-stone-400")}
          >
            <input type="radio" name="paket" value={c.id} checked={plan === c.id} onChange={() => setPlan(c.id)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
            <span className="min-w-0">
              <span className="block font-semibold text-stone-900">{c.title}</span>
              <span className="block text-sm text-stone-600">{limits(c.id)}</span>
              <span className="block text-sm text-stone-600">{c.after}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="key key-teal flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-base font-semibold">
        {pending ? t("Menyiapkan…", "Setting up…") : t("Lanjut ke setup", "Continue to setup")}
      </button>
    </form>
  );
}
