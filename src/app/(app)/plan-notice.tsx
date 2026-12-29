import Link from "next/link";
import type { CurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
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
    <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
      <p className="min-w-0">{t(`Akun ini dihapus ${formatDate(plan.closing_on, lang)}. Sampai hari itu semuanya masih bisa dipakai.`, `This account will be deleted on ${formatDate(plan.closing_on, lang)}. Until then everything still works.`)}</p>
      <Link href="/akun/hapus" className="key key-teal key-small inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 font-semibold">{t("Lihat atau batalkan", "See or cancel")}</Link>
    </div>
  );
  if (plan.waiting) return null; // waiting.tsx says so
  const left = trialDaysLeft(plan, todayJakarta());
  if (!plan.can_write) {
    return (
      <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
        <p className="min-w-0">
          {plan.paid_until ? t("Masa paket sudah habis.", "Your plan has ended.") : t("Masa coba sudah habis.", "Your trial has ended.")}{" "}
          {t("Semua data tetap bisa dilihat, tetapi belum bisa diubah.", "You can still see all your data, but can't change it.")}
          {!owner && t(" Hubungi pemilik kos.", " Ask the kos owner.")}
        </p>
        {owner && (
          <Link href="/langganan" className="key key-teal key-small inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 font-semibold">
            {t("Pilih paket", "Choose a plan")}
          </Link>
        )}
      </div>
    );
  }
  const paid = paidDaysLeft(plan, todayJakarta());
  if (owner && paid !== null) {
    return (
      <p role="status" className="mb-6 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">
        {paid === 0 ? t("Paket Anda berakhir hari ini.", "Your plan ends today.") : t(`Paket Anda berakhir ${paid} hari lagi.`, `Your plan ends in ${paid} day${paid === 1 ? "" : "s"}.`)}{" "}
        <Link href="/langganan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Perpanjang", "Renew")}</Link>
      </p>
    );
  }
  if (left === null || !owner) return null;
  return (
    <p role="status" className="mb-6 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">
      {left === 0 ? t("Hari terakhir masa coba.", "Last day of your trial.") : t(`Masa coba: sisa ${left} hari.`, `Trial: ${left} day${left === 1 ? "" : "s"} left.`)}{" "}
      <Link href="/langganan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Lihat paket", "See plans")}</Link>
    </p>
  );
}
