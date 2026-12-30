"use client";

import { PlanName } from "@/components/plan-tag";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { rupiah } from "@/lib/format";
import type { SnapConfig } from "@/lib/midtrans";
import { PLANS } from "@/lib/site";
import { subscribe, type PayState } from "./actions";

type Snap = { pay: (token: string, on: { onSuccess: () => void; onPending: () => void; onError: () => void; onClose: () => void }) => void };
const getSnap = () => (window as unknown as { snap?: Snap }).snap;

// Midtrans' script is only fetched when someone actually pays.
function loadSnap({ src, clientKey }: SnapConfig): Promise<Snap> {
  return new Promise((resolve, reject) => {
    const ready = getSnap();
    if (ready) return resolve(ready);
    const el = document.createElement("script");
    el.src = src;
    el.dataset.clientKey = clientKey;
    const fail = () => {
      el.remove();
      reject(new Error("snap.js"));
    };
    el.onload = () => {
      const snap = getSnap();
      if (snap) resolve(snap);
      else fail();
    };
    el.onerror = fail;
    document.head.append(el);
  });
}

const PAID = PLANS.filter((p) => p.price);

// Month or year, tap a plan, then one button to pay for it. Plans marked
// "soon" in site.ts show but can't be picked.
// main, others: with several properties, any plan but Juragan holds only the main one.
export function PlanPicker({ current, canPay, snap, main, others }: { current: string | null; canPay: boolean; snap: SnapConfig | null; main: string; others: number }) {
  const t = useT();
  const lang = useLang();
  const [yearly, setYearly] = useState(false);
  const open = PAID.filter((p) => !p.soon);
  const [picked, setPicked] = useState((open.find((p) => p.id === current) ?? open.find((p) => p.featured) ?? open[0]).id);
  const plan = open.find((p) => p.id === picked) ?? open[0];
  const price = yearly ? plan.yearly : plan.price;
  const per = yearly ? t("tahun", "year") : t("bulan", "month");
  const features = (lang === "en" ? plan.featuresEn : plan.featuresId).filter((x) => !/^(Segera|Coming soon): /.test(x));
  const [state, action, pending] = useActionState<PayState, FormData>(subscribe, { error: null });
  const months = yearly ? 12 : 1;
  const router = useRouter();
  const [ask, popup] = useAsk();
  const [failed, setFailed] = useState(false);
  const opened = useRef<PayState | null>(null);

  // The payment is ready: show Midtrans' window over this page, so the owner
  // never leaves Kozin. Whatever happens in it, the page then asks the server
  // for the real status.
  useEffect(() => {
    if (!snap || !state.token || opened.current === state) return;
    opened.current = state;
    const token = state.token;
    const done = () => router.refresh();
    loadSnap(snap)
      .then((s) => {
        s.pay(token, { onSuccess: done, onPending: done, onError: done, onClose: done });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [state, snap, router]);

  const error = state.error ?? (failed ? t("Jendela pembayaran tidak bisa dibuka. Periksa internet atau pemblokir iklan, lalu coba lagi.", "The payment window can't open. Check your internet or ad blocker, then try again.") : null);

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("Lama langganan", "Billing period")} className="inline-flex gap-1 rounded-2xl bg-seg p-1">
        {[false, true].map((y) => (
          <button
            key={String(y)}
            type="button"
            aria-pressed={yearly === y}
            onClick={() => setYearly(y)}
            className={"min-h-11 rounded-xl px-5 text-sm font-semibold " + (yearly === y ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}
          >
            {y ? t("Per tahun", "Yearly") : t("Per bulan", "Monthly")}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div role="radiogroup" aria-label={t("Pilih paket", "Choose a plan")} className="grid gap-3 sm:grid-cols-2">
        {PAID.map((p) => {
          const on = p.id === picked;
          return (
            <label
              key={p.id}
              className={
                "relative flex flex-col rounded-2xl p-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-500 " +
                (p.soon ? "bg-stone-50 ring-1 ring-stone-200" : on ? "cursor-pointer bg-emerald-50 ring-2 ring-emerald-700" : "cursor-pointer bg-white ring-1 ring-stone-200 hover:ring-stone-400")
              }
            >
              <input type="radio" name="pilihan" value={p.id} checked={on} disabled={p.soon} onChange={() => setPicked(p.id)} className="sr-only" />
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-h-8 items-center font-display text-lg font-bold text-stone-900"><PlanName id={p.id} name={p.name} /></span>
                {p.soon ? (
                  <span className="text-sm text-stone-600">{t("Segera hadir", "Coming soon")}</span>
                ) : (
                  <span aria-hidden="true" className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-full " + (on ? "bg-brand text-cream" : "ring-2 ring-stone-300")}>
                    {on && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                )}
              </span>
              <span className={"mt-2 font-display text-2xl font-medium tabular-nums " + (p.soon ? "text-stone-600" : "text-stone-900")}>
                {rupiah(yearly ? p.yearly : p.price)}
                <span className="text-sm text-stone-600"> /{per}</span>
              </span>
              <span className="mt-2 text-sm text-stone-600">{lang === "en" ? p.limitsEn : p.limitsId}</span>
              {p.id === current && <span className="mt-3 self-start rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">{t("Paket Anda", "Your plan")}</span>}
            </label>
          );
        })}
      </div>
      <div className="slab rounded-2xl bg-white p-5">
        <h3 className="text-base">{t(`Isi paket ${plan.name}`, `What's in ${plan.name}`)}</h3>
        <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm text-stone-700 sm:grid-cols-2">
          {features.map((x) => (
            <li key={x} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              {x}
            </li>
          ))}
        </ul>
        {canPay && (
          <form action={action} className="mt-5" onSubmit={(e) => {
            if (!others || plan.id === "juragan") return;
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            ask({
              title: t(`${plan.name} hanya untuk 1 properti`, `${plan.name} holds 1 property`),
              body: t(`${main} tetap aktif. ${others} properti lain hanya bisa dilihat, datanya tidak dihapus. Anda bisa memilih properti yang aktif di halaman ini.`, `${main} stays active. Your ${others} other ${others === 1 ? "property" : "properties"} can only be looked at; nothing is deleted. You can choose the active one on this page.`),
              yes: t(`Lanjut dengan ${plan.name}`, `Go on with ${plan.name}`), danger: false,
              run: () => startTransition(() => action(form)),
            });
          }}>
            {popup}
            <input type="hidden" name="plan" value={plan.id} />
            <input type="hidden" name="months" value={months} />
            <button
              type="submit"
              disabled={pending}
              className="key key-teal inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto"
            >
              {pending
                ? t("Membuka…", "Opening…")
                : plan.id === current
                  ? t(`Perpanjang ${plan.name}, ${rupiah(price)}`, `Renew ${plan.name}, ${rupiah(price)}`)
                  : t(`Bayar ${plan.name}, ${rupiah(price)}`, `Pay for ${plan.name}, ${rupiah(price)}`)}
            </button>
          </form>
        )}
      </div>
      {canPay && (
        <p className="text-sm text-stone-600">
          {t("Dengan membayar, Anda menyetujui ", "By paying you agree to the ")}
          <Link href="/ketentuan" className="font-semibold text-emerald-800 underline">{t("Ketentuan layanan", "Terms of service")}</Link>
          {t(" dan ", " and the ")}
          <Link href="/pengembalian-dana" className="font-semibold text-emerald-800 underline">{t("Kebijakan pengembalian dana", "Refund policy")}</Link>.
        </p>
      )}
    </div>
  );
}
