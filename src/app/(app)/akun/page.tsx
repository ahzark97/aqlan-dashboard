import Link from "next/link";
import { ChevronRight, KeyRound, LogOut, Sparkles } from "lucide-react";
import { logout } from "@/app/login/actions";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { trialDaysLeft } from "@/lib/plan";
import { PLANS } from "@/lib/site";

export const generateMetadata = () => titled("Akun saya", "My account");

// Behind the name in the menu: who you are, the plan (owners), password, log out.
export default async function AccountPage() {
  const [user, { t, lang }] = await Promise.all([getCurrentUser(), getT()]);
  if (!user.profile) return null; // the layout explains why
  const { plan, profile } = user;
  const owner = profile.role === "owner";
  const left = trialDaysLeft(plan, todayJakarta());
  const until = plan?.paid_until ?? plan?.trial_until;
  const planLine = !plan
    ? t("Lihat paket dan pembayaran", "See plans and payments")
    : [
        PLANS.find((p) => p.id === plan.plan)?.name ?? plan.plan,
        plan.comped
          ? t("gratis untuk kos ini", "free of charge for this kos")
          : !plan.can_write
            ? t("sudah berakhir", "ended")
            : left !== null
              ? t(`masa coba, sisa ${left} hari`, `trial, ${left} days left`)
              : until
                ? t(`aktif sampai ${formatDate(until, lang)}`, `active until ${formatDate(until, lang)}`)
                : t("tanpa batas waktu", "no end date"),
      ].join(", ");
  const row = "flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left hover:bg-stone-50 sm:px-5";
  const icon = "h-5 w-5 shrink-0 text-stone-500";
  const arrow = <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />;
  return (
    <div className="max-w-xl space-y-6">
      <PageHeader title={t("Akun saya", "My account")} />
      <div aria-hidden="true" className="kos-road pointer-events-none fixed inset-0 -z-10 md:left-72" />
      <div className="flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
        <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-xl font-bold text-on-gold">
          {profile.fullName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-stone-900">{profile.fullName}</p>
          <p className="text-sm text-stone-600">{owner ? t("Pemilik", "Owner") : t("Staf", "Staff")}</p>
          <p className="break-all text-sm text-stone-600">{user.email}</p>
        </div>
      </div>
      <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
        {owner && (
          <li>
            <Link href="/langganan" className={row}>
              <Sparkles className={icon} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{t("Langganan", "Subscription")}</span>
                <span className="block text-sm text-stone-600">{planLine}</span>
              </span>
              {arrow}
            </Link>
          </li>
        )}
        <li>
          <Link href="/login/atur-sandi" className={row}>
            <KeyRound className={icon} aria-hidden="true" />
            <span className="flex-1 font-medium text-stone-900">{t("Ganti kata sandi", "Change password")}</span>
            {arrow}
          </Link>
        </li>
        <li>
          <form action={logout}>
            <button type="submit" className={row}>
              <LogOut className={icon} aria-hidden="true" />
              <span className="flex-1 font-medium text-stone-900">{t("Keluar", "Log out")}</span>
            </button>
          </form>
        </li>
      </ul>
    </div>
  );
}
