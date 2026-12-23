"use client";

import { useState } from "react";
import { useLang, useT } from "@/components/lang-provider";
import { PLANS } from "@/lib/site";

// Features marked "Segera:" / "Coming soon:" go in a quiet line at the
// bottom instead of the checklist.
const isSoon = (f: string) => /^(Segera|Coming soon): /.test(f);

// The price cards. Tapping (or tabbing into) a card highlights it; the
// featured plan (Basic) starts highlighted and keeps its badge.
export function PlanCards({ open }: { open: boolean }) {
  const t = useT();
  const lang = useLang();
  const [picked, setPicked] = useState(
    PLANS.find((p) => p.featured)?.id ?? PLANS[0].id,
  );
  return (
    <ul className="mt-12 grid items-stretch gap-6 md:grid-cols-2 xl:grid-cols-4 xl:gap-5">
      {PLANS.map((p) => {
        const on = p.id === picked;
        return (
          <li
            key={p.id}
            onClick={() => setPicked(p.id)}
            onFocus={() => setPicked(p.id)}
            aria-current={on ? "true" : undefined}
            className={
              "relative flex h-full cursor-pointer flex-col rounded-2xl p-6 sm:p-7 transition-[background-color,box-shadow] duration-200 " +
              (on
                ? "bg-chrome text-cream shadow-2xl ring-2 ring-gold-500"
                : "bg-stone-50 ring-1 ring-stone-200 hover:ring-stone-400")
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
            <h3 className="font-display text-2xl font-extrabold">{p.name}</h3>
            <p
              className={
                "mt-1 min-h-10 text-sm " + (on ? "text-chrome-ink/80" : "text-stone-600")
              }
            >
              {lang === "en" ? p.forEn : p.forId}
            </p>
            <p className="mt-5 font-display text-3xl font-extrabold tabular-nums">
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
                  "mt-1 min-h-12 text-sm " +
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
            ) : (
              // Fills the yearly-price slot so the limits line lines up.
              <p className={"mt-1 min-h-12 text-sm " + (on ? "text-chrome-ink/80" : "text-stone-600")}>
                {t("Tanpa batas waktu. Tanpa kartu kredit.", "No time limit. No credit card.")}
              </p>
            )}
            <p className={"mt-4 flex min-h-16 items-center rounded-xl px-3 py-2 text-sm font-semibold " + (on ? "bg-white/10 text-cream" : "bg-white text-stone-800 ring-1 ring-stone-200")}>
              {lang === "en" ? p.limitsEn : p.limitsId}
            </p>
            {p.hookId && (
              <p className={"mt-3 rounded-xl px-3 py-2 text-sm font-semibold " + (on ? "bg-gold-500/15 text-gold-400" : "bg-gold-50 text-gold-700 ring-1 ring-gold-200")}>
                {lang === "en" ? p.hookEn : p.hookId}
              </p>
            )}
            {p.trialDays ? (
              <p
                className={
                  "mt-3 inline-flex self-start rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200"
                }
              >
                {t(
                  `Coba gratis ${p.trialDays} hari`,
                  `${p.trialDays}-day free trial`,
                )}
              </p>
            ) : null}
            <ul className={"mt-6 space-y-3 border-t pt-5 text-[0.95rem] " + (on ? "border-white/10" : "border-stone-200")}>
              {(lang === "en" ? p.featuresEn : p.featuresId).filter((f) => !isSoon(f)).map((f) => (
                <li key={f} className="flex gap-2.5 leading-snug">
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
            <div className="flex-1" />
            {(lang === "en" ? p.featuresEn : p.featuresId).some(isSoon) && (
              <p className={"mt-5 text-xs leading-relaxed " + (on ? "text-chrome-ink/70" : "text-stone-500")}>
                {t("Direncanakan, belum ada tanggal: ", "Planned, no date yet: ")}
                {(lang === "en" ? p.featuresEn : p.featuresId)
                  .filter(isSoon)
                  .map((f) => f.replace(/^(Segera|Coming soon): /, ""))
                  .join(" · ")}
                {t(". Belum termasuk di harga ini.", ". Not part of this price yet.")}
              </p>
            )}
            <a
              href={open && !p.soon ? "/daftar" : "#kontak"}
              className={
                "mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " +
                (on
                  ? "bg-gold-500 text-on-gold hover:bg-gold-400"
                  : "bg-white text-stone-900 ring-1 ring-stone-300 hover:ring-stone-400")
              }
            >
              {!open || p.soon
                ? t("Segera hadir · kabari saya", "Coming soon · notify me")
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
  );
}
