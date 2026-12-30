import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { PLANS } from "@/lib/site";
import type { CurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { formatDate, shortDate } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import { paidDaysLeft, trialDaysLeft } from "@/lib/plan";

// Above every page: the days left of a trial, the last week of a paid plan,
// or why nothing can be changed.
export async function PlanNotice({ user }: { user: CurrentUser }) {
  const { plan, profile } = user;
  if (!plan) return null;
  const { t, lang } = await getT();
  const owner = profile?.role === "owner";
  if (owner && plan.closing_on && plan.close_open) return (
    <Strip urgent title={t(`Akun ini dihapus ${formatDate(plan.closing_on, lang)}`, `This account will be deleted on ${formatDate(plan.closing_on, lang)}`)}
      note={t("Sampai hari itu semuanya masih bisa dipakai.", "Until then everything still works.")} href="/akun/hapus" button={t("Lihat atau batalkan", "See or cancel")} />
  );
  if (plan.waiting) return null; // waiting.tsx says so
  const left = trialDaysLeft(plan, todayJakarta());
  if (!plan.can_write && plan.left_out) return (
    <Strip urgent title={t("Properti ini hanya bisa dilihat", "You can only look at this property")}
      note={t("Paket sekarang hanya untuk satu properti. Datanya tetap tersimpan.", "The plan now holds one property. The data is kept.") + (owner ? "" : t(" Hubungi pemilik kos.", " Ask the kos owner."))}
      href={owner ? "/langganan#properti" : undefined} button={t("Atur", "Choose")} />
  );
  if (!plan.can_write) return (
    <Strip urgent title={plan.paid_until ? t("Masa paket sudah habis", "Your plan has ended") : t("Masa coba sudah habis", "Your trial has ended")}
      note={t("Semua data tetap bisa dilihat, tetapi belum bisa diubah.", "You can still see all your data, but can't change it.") + (owner ? "" : t(" Hubungi pemilik kos.", " Ask the kos owner."))}
      href={owner ? "/langganan" : undefined} button={t("Pilih paket", "Choose a plan")} />
  );
  if (!owner) return null;
  const name = PLANS.find((p) => p.id === plan.plan)?.name ?? "Kozin";
  const rest = (n: number, until: string) => (n === 0 ? t("Hari ini hari terakhir", "Today is the last day") : t(`Sisa ${n} hari, sampai ${shortDate(until, lang)}`, `${n} day${n === 1 ? "" : "s"} left, until ${shortDate(until, lang)}`));
  const paid = paidDaysLeft(plan, todayJakarta());
  if (paid !== null) return <Strip days={paid} of={7} title={t(`Paket ${name} hampir habis`, `Your ${name} plan is ending`)} note={rest(paid, plan.paid_until!)} href="/langganan" button={t("Perpanjang", "Renew")} />;
  if (left === null) return null;
  return <Strip days={left} of={PLANS.find((p) => p.id === plan.plan)?.trialDays ?? 14} title={t(`Masa coba ${name}`, `${name} trial`)} note={rest(left, plan.trial_until!)} href="/langganan" button={t("Lihat paket", "See plans")} />;
}

// One slim row for every notice about the plan. With days: a ring that empties
// as they pass, and a button that turns gold in the last week.
function Strip({ days, of = 14, urgent, title, note, href, button }: { days?: number; of?: number; urgent?: boolean; title: string; note: string; href?: string; button: string }) {
  const round = 2 * Math.PI * 18;
  return (
    <div role="status" className={"slab mb-6 flex items-center gap-3 rounded-2xl p-3 sm:px-4 " + (urgent ? "bg-red-50" : "bg-white")}>
      {days !== undefined ? (
        <span aria-hidden="true" className="relative grid h-11 w-11 shrink-0 place-items-center">
          <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="4">
            <circle cx="22" cy="22" r="18" className="stroke-stone-200" />
            {days > 0 && <circle cx="22" cy="22" r="18" className="stroke-gold-500" strokeLinecap="round" strokeDasharray={`${round * Math.min(1, days / of)} ${round}`} />}
          </svg>
          <span className="font-display text-base font-bold tabular-nums text-stone-900">{days}</span>
        </span>
      ) : (
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-100 text-red-700"><TriangleAlert className="h-5 w-5" /></span>
      )}
      <div className="min-w-0 flex-1">
        <p className={"font-semibold leading-tight " + (urgent ? "text-red-800" : "text-stone-900")}>{title}</p>
        <p className={"mt-0.5 text-sm leading-snug " + (urgent ? "text-red-800" : "text-stone-600")}>{note}</p>
      </div>
      {href && <Link href={href} className={"key key-small inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 text-center text-sm font-semibold " + (urgent ? "key-teal" : days !== undefined && days <= 7 ? "key-gold" : "key-plain")}>{button}</Link>}
    </div>
  );
}
