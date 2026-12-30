"use client";

import { PlanName } from "@/components/plan-tag";
import { useState } from "react";
import { Check, ChevronDown, Clock } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { PLANS, waLink } from "@/lib/site";
import { Num } from "./num";

// Features marked "Segera:" / "Coming soon:" are planned: listed in one
// line under the ticked ones, with a clock; the note under the prices (sections.tsx) says what that means.
const isSoon = (f: string) => /^(Segera|Coming soon): /.test(f);

// The six that matter most per plan (owner, 29 Dec 2026); the rest opens on a tap.
// They stand first in PLANS.
const FIRST = 6;

// The price cards. Tapping (or tabbing into) a card highlights it; the
// featured plan (Pro) starts highlighted and keeps its badge.
export function PlanCards({ open }: { open: boolean }) {
  const t = useT();
  const lang = useLang();
  const [picked, setPicked] = useState(
    PLANS.find((p) => p.featured)?.id ?? PLANS[0].id,
  );
  const [all, setAll] = useState(false); // the long lists, opened together so the cards stay level
  return (
    <>
    {/* Phones and tablets: one plan at a time, chosen here; long cards are a lot of scrolling. */}
    <div role="group" aria-label={t("Pilih paket", "Choose a plan")} className="mb-7 grid grid-cols-3 gap-1.5 lg:hidden">
      {PLANS.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === picked}
          onClick={() => setPicked(p.id)}
          className={"key flex min-h-14 flex-col items-center justify-center rounded-xl text-sm font-semibold " + (p.id === picked ? "key-on key-down" : "key-plain")}
        >
          {p.name}
          <span className="text-xs font-medium tabular-nums">{p.price ? `${p.price / 1000}${t("rb", "k")}` : "Rp0"}</span>
        </button>
      ))}
    </div>
    <ul className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.45fr_1fr]">
      {PLANS.map((p) => {
        const on = p.id === picked;
        const ready = (lang === "en" ? p.featuresEn : p.featuresId).filter((f) => !isSoon(f));
        const long = ready.length > FIRST + 1; // a tap for one more line saves no room
        return (
          <li
            key={p.id}
            data-plan={p.id}
            onClick={() => setPicked(p.id)}
            onFocus={() => setPicked(p.id)}
            aria-current={on ? "true" : undefined}
            className={
              "slab slab-lift rise relative h-full cursor-pointer flex-col rounded-2xl p-6 lg:flex " +
              (on ? "flex " : "hidden ") +
              (on
                ? "slab-on slab-glass [--glass:var(--color-air-pick)] text-air-ink"
                : "slab-glass plan-quiet")
            }
          >
            {p.badgeId && !p.soon && (
              <span className={"absolute -top-3 right-6 rounded-full px-3 py-1 text-xs font-bold " + (p.featured ? "bg-gold-500 text-on-gold" : "bg-white text-stone-700 ring-1 ring-stone-300")}>
                {lang === "en" ? p.badgeEn : p.badgeId}
              </span>
            )}
            {p.soon && (
              <span className="absolute -top-3 right-6 rounded-full bg-stone-200 px-3 py-1 text-xs font-bold text-stone-700">
                {t("Segera hadir", "Coming soon")}
              </span>
            )}
            <h3 className="flex min-h-9 items-center text-lg"><PlanName id={p.id} name={p.name} /></h3>
            <p
              className={
                "mt-1 text-sm lg:min-h-[2lh] " + (on ? "text-air-soft" : "text-stone-600")
              }
            >
              {lang === "en" ? p.forEn : p.forId}
            </p>
            <p className="mt-5 font-display text-3xl font-bold tabular-nums">
              {p.price === 0
                ? "Rp0"
                : p.price
                  ? <Num value={p.price} />
                  : t("Tanya harga", "Ask for price")}
              {p.price ? (
                <span className={"text-base font-semibold " + (on ? "text-air-soft" : "text-stone-600")}>
                  {" "}
                  /{t("bulan", "month")}
                </span>
              ) : null}
            </p>
            {/* same height on every card, so the lines below start level */}
            <p className={"mt-1.5 min-h-[2lh] text-sm " + (on ? "text-air-soft" : "text-stone-600")}>
              {p.price && p.yearly ? (
                <>
                  {t("Setahun ", "A year is ")}
                  <span className="font-semibold tabular-nums">Rp{p.yearly.toLocaleString("id-ID")}</span>
                  {p.price * 12 > p.yearly && (
                    <span className={"block font-bold " + (on ? "text-air-gold" : "text-emerald-800")}>
                      {t(`Hemat Rp${(p.price * 12 - p.yearly).toLocaleString("id-ID")} setahun.`, `Saves Rp${(p.price * 12 - p.yearly).toLocaleString("id-ID")} a year.`)}
                    </span>
                  )}
                </>
              ) : (
                t("Tanpa batas waktu. Tanpa kartu kredit.", "No time limit. No credit card.")
              )}
            </p>
            <p className={"mt-5 border-t pt-5 text-sm font-bold " + (on ? "border-air-ink/10 text-air-ink" : "border-stone-200 text-stone-900")}>
              {lang === "en" ? p.limitsEn : p.limitsId}
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              {(long && !all ? ready.slice(0, FIRST) : ready).map((f) => (
                <li key={f} className="flex gap-2.5 leading-snug">
                  {/* a plan that isn't open yet has nothing to tick off */}
                  {p.soon
                    ? <Clock className="mt-0.5 h-5 w-5 shrink-0 p-0.5 text-gold-700" aria-hidden="true" />
                    : <Check className={"mt-0.5 h-5 w-5 shrink-0 " + (on ? "text-air-gold" : "text-emerald-700")} strokeWidth={2.4} aria-hidden="true" />}
                  {f}
                </li>
              ))}
            </ul>
            {long && (
              <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={"mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold " + (on ? "text-air-gold" : "text-emerald-800")}>
                {all ? t("Tampilkan lebih sedikit", "Show fewer") : t(`Lihat ${ready.length - FIRST} lainnya`, `See ${ready.length - FIRST} more`)}
                <ChevronDown className={"h-4 w-4 transition-transform " + (all ? "rotate-180" : "")} aria-hidden="true" />
              </button>
            )}
            {(all || !long) && (lang === "en" ? p.featuresEn : p.featuresId).some(isSoon) && (
              <p className={"mt-3 flex gap-2.5 text-sm leading-snug " + (on ? "text-air-soft" : "text-stone-600")}>
                <Clock className="mt-0.5 h-5 w-5 shrink-0 p-0.5 opacity-80" aria-hidden="true" />
                <span>
                  <span className="font-semibold">{t("Segera:", "Soon:")}</span>{" "}
                  {(lang === "en" ? p.featuresEn : p.featuresId).filter(isSoon).map((f) => f.replace(/^(Segera|Coming soon): /, "")).join(", ")}
                </span>
              </p>
            )}
            <div className="flex-1" />
            <a
              href={open && !p.soon ? "/daftar" : "#kontak"}
              className={
                "key mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " +
                (on ? "key-gold" : "key-plain")
              }
            >
              {p.soon
                ? t("Segera hadir · kabari saya", "Coming soon · notify me")
                : !open
                  ? t("Gabung daftar tunggu", "Join the waitlist")
                : p.trialDays
                  ? t(`Coba ${p.trialDays} hari`, `Try ${p.trialDays} days`)
                  : p.price
                    ? t(`Daftar untuk ${p.name}`, `Sign up for ${p.name}`)
                    : t("Daftar gratis", "Sign up free")}
            </a>
          </li>
        );
      })}
    </ul>
    <p className="mt-8 text-center font-semibold">
      {t("Punya lebih dari 8 properti? ", "Running more than 8 properties? ")}
      <a href={waLink(t("Halo, saya punya lebih dari 8 properti dan mau tanya soal Kozin.", "Hi, I run more than 8 properties and have a question about Kozin."))} target="_blank" rel="noopener noreferrer" className="text-emerald-800 underline">
        {t("Ngobrol dengan Kozin", "Talk to Kozin")}
      </a>
    </p>
    </>
  );
}
