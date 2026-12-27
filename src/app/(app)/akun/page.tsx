import Link from "next/link";
import { ChevronRight, DoorOpen, KeyRound, LogOut, ShieldCheck, Signature, Sparkles } from "lucide-react";
import { logout } from "@/app/login/actions";
import { NightSky } from "@/components/motion";
import { MovingStreet } from "@/components/moving-street";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { trialDaysLeft } from "@/lib/plan";
import { devices } from "@/lib/second-step";
import { PLANS } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = () => titled("Akun saya", "My account");

// The road down to the street, sweeping right through the room beside the cards
// on a computer and below them on a phone. Colours as on the landing page.
const ROADS: [box: string, w: number, d: string, show: string][] = [
  ["390 844", 40, "M110-150C110-30 322-40 322 90C322 240 66 190 66 340C66 490 324 420 324 570C324 700 120 680 120 880", "md:hidden"],
  ["992 900", 64, "M640-120C640 30 908 20 908 190C908 350 696 320 696 480C696 640 908 610 908 770C908 890 780 880 780 980", "hidden md:block"],
];
function Road() {
  return ROADS.map(([box, w, d, show]) => (
    <svg key={box} aria-hidden="true" viewBox={`0 0 ${box}`} preserveAspectRatio="xMaxYMid slice" fill="none" className={"absolute inset-0 h-full w-full " + show}>
      <path d={d} strokeWidth={w + 7} className="stroke-lane-edge" />
      <path d={d} strokeWidth={w} className="stroke-lane" />
      <path d={d} strokeWidth="2" strokeDasharray="12 14" strokeLinecap="round" className="stroke-lane-dash" />
    </svg>
  ));
}

// Behind the name in the menu: who you are, the plan (owners), password, log out.
export default async function AccountPage() {
  const [user, { t, lang }] = await Promise.all([getCurrentUser(), getT()]);
  if (!user.profile) return null; // the layout explains why
  const { plan, profile } = user;
  const owner = profile.role === "owner";
  const phones = (await devices(await createClient())).length;
  const left = trialDaysLeft(plan, todayJakarta());
  const until = plan?.paid_until ?? plan?.trial_until;
  const planLine = !plan
    ? t("Lihat paket dan pembayaran", "See plans and payments")
    : [
        PLANS.find((p) => p.id === plan.plan)?.name ?? plan.plan,
        plan.waiting
          ? t("menunggu akses dibuka", "waiting for access")
          : plan.comped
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
    <>
    {/* Little on this page, so the space around it gets the whole kampung. */}
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Road />
      <NightSky toggle={false} meteors />
    </div>
    <div className="pointer-events-none tab-fade fixed inset-x-3 bottom-[4.25rem] md:inset-x-0 md:bottom-0 [&_button]:pointer-events-auto">
      <MovingStreet />
    </div>
    <div className="relative z-10 max-w-xl space-y-6">
      <PageHeader pic="person" title={t("Akun saya", "My account")} />
      <div className="slab flex items-center gap-4 rounded-2xl bg-white p-5">
        <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-xl font-bold text-on-gold">
          {profile.fullName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-stone-900">{profile.fullName}</p>
          <p className="text-sm text-stone-600">{owner ? t("Pemilik", "Owner") : t("Staf", "Staff")}</p>
          <p className="break-all text-sm text-stone-600">{user.email}</p>
        </div>
      </div>
      <ul className="slab divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white">
        {plan?.kozin && (
          <li>
            <Link href="/akun/antrean" className={row}>
              <DoorOpen className={icon} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{t("Antrean pendaftar", "Sign-up queue")}</span>
                <span className="block text-sm text-stone-600">{t("Pemilik baru yang menunggu akses", "New owners waiting for access")}</span>
              </span>
              {arrow}
            </Link>
          </li>
        )}
        {owner && !plan?.waiting && (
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
        {owner && (
          <li>
            <Link href="/akun/tanda-tangan" className={row}>
              <Signature className={icon} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{t("Tanda tangan", "Signature")}</span>
                <span className="block text-sm text-stone-600">{t("Untuk kwitansi PDF", "For PDF receipts")}</span>
              </span>
              {arrow}
            </Link>
          </li>
        )}
        <li>
          <Link href="/akun/dua-langkah" className={row}>
            <ShieldCheck className={icon} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-stone-900">{t("Login dua langkah", "Two-step sign-in")}</span>
              <span className={"block text-sm " + (phones ? "text-emerald-800" : "text-stone-600")}>{phones ? t("Menyala", "On") : t("Belum menyala. Disarankan.", "Off. Recommended.")}</span>
            </span>
            {arrow}
          </Link>
        </li>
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
    </>
  );
}
