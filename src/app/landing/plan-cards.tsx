"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { PLANS } from "@/lib/site";

// Features marked "Segera:" / "Coming soon:" are planned: listed under the
// ticked ones with a clock, and the note below the cards says what that means.
const isSoon = (f: string) => /^(Segera|Coming soon): /.test(f);

// The price cards. Tapping (or tabbing into) a card highlights it; the
// featured plan (Pro) starts highlighted and keeps its badge.
export function PlanCards({ open }: { open: boolean }) {
  const t = useT();
  const lang = useLang();
  const [picked, setPicked] = useState(
    PLANS.find((p) => p.featured)?.id ?? PLANS[0].id,
  );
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
          className={"key flex min-h-14 flex-col items-center justify-center rounded-xl text-sm font-semibold " + (p.id === picked ? "key-gold key-down" : "key-plain")}
        >
          {p.name}
          <span className="text-xs font-medium tabular-nums opacity-80">{p.price ? `${p.price / 1000}${t("rb", "k")}` : "Rp0"}</span>
        </button>
      ))}
    </div>
    <ul className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.45fr_1fr]">
      {PLANS.map((p) => {
        const on = p.id === picked;
        return (
          <li
            key={p.id}
            onClick={() => setPicked(p.id)}
            onFocus={() => setPicked(p.id)}
            aria-current={on ? "true" : undefined}
            className={
              "slab slab-lift relative h-full cursor-pointer flex-col rounded-3xl p-6 lg:flex " +
              (on ? "flex " : "hidden ") +
              (on
                ? "slab-on bg-air-pick text-air-ink"
                : "bg-white")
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
            <h3 className="text-lg">{p.name}</h3>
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
                  ? `Rp${p.price.toLocaleString("id-ID")}`
                  : t("Tanya harga", "Ask for price")}
              {p.price ? (
                <span className="text-base font-semibold opacity-70">
                  {" "}
                  /{t("bulan", "month")}
                </span>
              ) : null}
            </p>
            {p.price && p.yearly ? (
              <p
                className={
                  "mt-1 min-h-14 text-sm " +
                  (on ? "text-air-soft" : "text-stone-600")
                }
              >
                {t("atau", "or")}{" "}
                <span className="font-semibold tabular-nums">
                  Rp{p.yearly.toLocaleString("id-ID")}
                </span>{" "}
                /{t("tahun", "year")}
                {p.price * 12 > p.yearly && (
                  <span
                    className={
                      "mt-1 block w-fit whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold " +
                      (on
                        ? "bg-gold-500 text-on-gold"
                        : "bg-emerald-100 text-emerald-800")
                    }
                  >
                    {t(
                      `hemat ${Math.round((p.price * 12 - p.yearly) / p.price)} bulan`,
                      `${Math.round((p.price * 12 - p.yearly) / p.price)} months free`,
                    )}
                  </span>
                )}
              </p>
            ) : (
              // Fills the yearly-price slot so the limits line lines up.
              <p className={"mt-1 min-h-14 text-sm " + (on ? "text-air-soft" : "text-stone-600")}>
                {t("Tanpa batas waktu. Tanpa kartu kredit.", "No time limit. No credit card.")}
              </p>
            )}
            <p className={"mt-4 flex min-h-16 items-center rounded-xl px-3 py-2 text-sm font-semibold " + (on ? "bg-air-ink/5 text-air-ink" : "bg-stone-50 text-stone-800 ring-1 ring-stone-200")}>
              {lang === "en" ? p.limitsEn : p.limitsId}
            </p>
            <ul className={"mt-6 space-y-3 border-t pt-5 text-sm " + (on ? "border-air-ink/10" : "border-stone-200")}>
              {(lang === "en" ? p.featuresEn : p.featuresId).filter((f) => !isSoon(f)).map((f) => (
                <li key={f} className="flex gap-2.5 leading-snug">
                  <svg
                    viewBox="0 0 24 24"
                    className={
                      "mt-0.5 h-5 w-5 shrink-0 " +
                      (on ? "text-air-gold" : "text-emerald-700")
                    }
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>
            {(lang === "en" ? p.featuresEn : p.featuresId).some(isSoon) && (
              <ul className={"mt-3 space-y-2 text-sm " + (on ? "text-air-soft" : "text-stone-600")}>
                {(lang === "en" ? p.featuresEn : p.featuresId).filter(isSoon).map((f) => (
                  <li key={f} className="flex gap-2.5 leading-snug">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 p-0.5 opacity-80" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{t("Segera:", "Soon:")}</span> {f.replace(/^(Segera|Coming soon): /, "")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {p.hookId && (
              <p className={"mt-5 rounded-xl px-3 py-2 text-sm font-semibold " + (on ? "bg-gold-500/15 text-air-gold" : "bg-gold-50 text-gold-700 ring-1 ring-gold-200")}>
                {lang === "en" ? p.hookEn : p.hookId}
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
    <p className="mt-5 text-center text-sm text-stone-600">
      {t("Segera = sedang direncanakan, belum ada tanggal, dan belum termasuk di harga sekarang.", "Soon = planned, with no date yet, and not part of today's price.")}
    </p>
    </>
  );
}
