"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Popup, popupNo } from "@/components/popup";
import { TRIAL_OFFER } from "@/lib/tips";

type Props = { left: number; name: string; facts: { n: string; label: string }[]; net: { amount: string; month: string } | null; price: string; perDay: string; yearly: string; saves: string };

// Shown once (trial-offer.tsx). Seen counts from the moment it opens, which
// also keeps the feature tips quiet for that day.
export function TrialPopup({ left, name, facts, net, price, perDay, yearly, saves }: Props) {
  const t = useT(), router = useRouter();
  const [open, setOpen] = useState(true);
  useEffect(() => { void fetch("/tip", { method: "POST", body: TRIAL_OFFER, keepalive: true }).catch(() => {}); }, []);
  if (!open) return null;
  const title = left === 0 ? t("Hari ini hari terakhir masa coba", "Today is the last day of your trial") : t(`Masa coba tinggal ${left} hari`, `${left} day${left === 1 ? "" : "s"} left of your trial`);
  return (
    <Popup title={title} icon={Sparkles} onClose={() => setOpen(false)}>
      {(facts.length > 0 || net) && (
        <div className="space-y-2">
          <p className="text-sm text-stone-700">{t("Sejauh ini di Kozin:", "So far in Kozin:")}</p>
          {facts.length > 0 && (
            <ul className="flex gap-2">
              {facts.map((f) => <li key={f.label} className="min-w-0 flex-1 rounded-xl bg-stone-50 px-2 py-2.5 text-center ring-1 ring-stone-200"><span className="block font-display text-xl font-bold tabular-nums text-emerald-800">{f.n}</span><span className="block text-xs leading-tight text-stone-600">{f.label}</span></li>)}
            </ul>
          )}
          {net && <p className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900"><span>{t(`Untung bersih ${net.month}`, `Net profit, ${net.month}`)}</span><strong className="font-display text-base tabular-nums">{net.amount}</strong></p>}
        </div>
      )}
      <div className="text-sm leading-relaxed text-stone-700">
        <p><strong className="text-stone-900">{t(`${name} ${price} per bulan`, `${name} is ${price} a month`)}</strong>{t(`, sekitar ${perDay} per hari. Bayar setahun ${yearly}, hemat ${saves}.`, `, about ${perDay} a day. A year is ${yearly}, which saves ${saves}.`)}</p>
        <p className="mt-2 text-xs text-stone-600">{t("Tidak ada tagihan otomatis, dan data Anda tetap bisa dilihat. Sampai 10 kamar atau rumah tanpa staf juga bisa lanjut dengan paket Free.", "Nothing is charged automatically, and you can always see your data. Up to 10 rooms or houses without staff can also go on with the Free plan.")}</p>
      </div>
      <div className="grid gap-2 sm:flex sm:flex-row-reverse">
        <button type="button" onClick={() => { setOpen(false); router.push("/langganan"); }} className="key key-gold key-small min-h-11 rounded-xl px-5 text-sm font-semibold">{t(`Lanjut dengan ${name}`, `Go on with ${name}`)}</button>
        <button type="button" data-safe onClick={() => setOpen(false)} className={popupNo}>{t("Nanti saja", "Not now")}</button>
      </div>
    </Popup>
  );
}
