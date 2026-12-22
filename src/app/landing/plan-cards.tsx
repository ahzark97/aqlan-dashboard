"use client";

import { useState } from "react";
import { useLang, useT } from "@/components/lang-provider";
import { PLANS } from "@/lib/site";

// The price cards. Tapping (or tabbing into) a card highlights it; Basic, the
// usual fit, starts highlighted and keeps its badge.
export function PlanCards() {
  const t = useT();
  const lang = useLang();
  const [picked, setPicked] = useState(
    PLANS.find((p) => p.featured)?.id ?? PLANS[0].id,
  );
  return (
    <ul className="mt-10 grid items-start gap-5 md:grid-cols-2 xl:grid-cols-4">
      {PLANS.map((p) => {
        const on = p.id === picked;
        return (
          <li
            key={p.id}
            onClick={() => setPicked(p.id)}
            onFocus={() => setPicked(p.id)}
            aria-current={on ? "true" : undefined}
            className={
              "relative cursor-pointer rounded-2xl p-6 transition-[background-color,box-shadow,margin] duration-200 " +
              (on
                ? "bg-chrome text-cream shadow-2xl ring-2 ring-gold-500 xl:-mt-4 xl:pb-10"
                : "bg-stone-50 ring-1 ring-stone-200 hover:ring-stone-400")
            }
          >
            {p.featured && (
              <span className="absolute -top-3 right-6 rounded-full bg-gold-500 px-3 py-1 text-xs font-bold text-on-gold">
                {t("Paling pas untuk kos kecil", "Best fit for a small kos")}
              </span>
            )}
            {p.soon && (
              <span className="absolute -top-3 right-6 rounded-full bg-stone-200 px-3 py-1 text-xs font-bold text-stone-700">
                {t("Segera hadir", "Coming soon")}
              </span>
            )}
            <h3 className="font-display text-2xl font-extrabold">{p.name}</h3>
            <p
              className={
                "mt-1 text-sm " + (on ? "text-chrome-ink/80" : "text-stone-600")
              }
            >
              {lang === "en" ? p.forEn : p.forId}
            </p>
            <p className="mt-5 font-display text-3xl font-extrabold tabular-nums">
              {p.price === 0
                ? t("Gratis", "Free")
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
                  "mt-1 text-sm " +
                  (on ? "text-chrome-ink/80" : "text-stone-600")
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
                      "ml-2 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold " +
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
            ) : null}
            {p.trialDays ? (
              <p
                className={
                  "mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-bold " +
                  (on
                    ? "bg-white/10 text-cream"
                    : "bg-emerald-100 text-emerald-800")
                }
              >
                {t(
                  `Coba gratis ${p.trialDays} hari`,
                  `${p.trialDays}-day free trial`,
                )}
              </p>
            ) : null}
            <ul className="mt-5 space-y-2.5">
              {(lang === "en" ? p.featuresEn : p.featuresId).map((f) => (
                <li key={f} className="flex gap-2.5">
                  <svg
                    viewBox="0 0 24 24"
                    className={
                      "mt-0.5 h-5 w-5 shrink-0 " +
                      (on ? "text-gold-400" : "text-emerald-700")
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
            <a
              href="#kontak"
              className={
                "mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " +
                (on
                  ? "bg-gold-500 text-on-gold hover:bg-gold-400"
                  : "bg-white text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400")
              }
            >
              {t("Segera hadir · kabari saya", "Coming soon · notify me")}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
