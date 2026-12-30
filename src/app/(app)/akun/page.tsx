import { InstallApp } from "./install-app";
import { roleName } from "@/lib/staff-roles";
import { PlanTag } from "@/components/plan-tag";
import Link from "next/link";
import { ChevronRight, DoorOpen, KeyRound, LogOut, Presentation, ShieldCheck, Signature, Sparkles } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { NightSky } from "@/components/motion";
import { PageHeader } from "@/components/page-header";
import { LampLight, RoadThing, type RoadSpot } from "@/components/road-thing";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { trialDaysLeft } from "@/lib/plan";
import { devices } from "@/lib/second-step";
import { PLANS } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = () => titled("Akun saya", "My account");

// The road, sweeping right through the room beside the cards
// on a computer and below them on a phone. Colours as on the landing page.
const ROADS: [box: string, w: number, d: string, show: string][] = [
  ["390 844", 40, "M110-150C110-30 322-40 322 90C322 240 66 190 66 340C66 490 324 420 324 570C324 700 120 680 120 880", "md:hidden"],
  ["992 900", 64, "M640-120C640 30 908 20 908 190C908 350 696 320 696 480C696 640 908 610 908 770C908 890 780 880 780 980", "hidden md:block"],
];
// Beside the road on a computer; on a phone the cards leave no room for them.
const SPOTS: RoadSpot[] = [
  { kind: "tree", x: 968, y: 292, size: 84 }, { kind: "lamp", x: 792, y: 298, size: 100 }, { kind: "mailbox", x: 738, y: 312, size: 52 },
  { kind: "rack", x: 908, y: 408, size: 86 }, { kind: "cat", x: 834, y: 412, size: 36 }, { kind: "gallon", x: 972, y: 414, size: 31 },
  { kind: "cart", x: 928, y: 526, size: 105 }, { kind: "pot", x: 846, y: 504, size: 38 }, { kind: "gas", x: 982, y: 534, size: 28 },
  { kind: "sign", x: 822, y: 584, size: 65 }, { kind: "bench", x: 934, y: 616, size: 67 }, { kind: "bicycle", x: 752, y: 652, size: 79 },
  { kind: "scooter", x: 806, y: 738, size: 74 },
];
const GRASS = [[838, 232], [770, 318], [886, 318], [866, 356], [806, 436], [872, 452], [958, 442], [784, 520], [884, 548], [960, 560], [852, 612], [790, 664]];
const STONES = [[858, 246], [788, 330], [934, 352], [820, 470], [900, 468], [796, 548], [976, 582], [874, 598], [806, 622]];
function Road() {
  return ROADS.map(([box, w, d, show]) => (
    <svg key={box} aria-hidden="true" viewBox={`0 0 ${box}`} preserveAspectRatio="xMaxYMid slice" fill="none" className={"absolute inset-0 h-full w-full " + show}>
      <path d={d} strokeWidth={w + 7} className="stroke-lane-edge" />
      <path d={d} strokeWidth={w} className="stroke-lane" />
      <path d={d} strokeWidth="2" strokeDasharray="12 14" strokeLinecap="round" className="stroke-lane-dash" />
      {/* road studs, one in every fourth space between the dashes */}
      <path d={d} strokeWidth="4.5" strokeDasharray="0 104" strokeDashoffset="-19" strokeLinecap="round" className="stroke-lane-stud" />
      {w > 50 && (
        <>
          <LampLight />
          <path d={GRASS.map(([x, y]) => `M${x - 3} ${y}l-3-6M${x} ${y}v-9M${x + 3} ${y}l3-6`).join("")} strokeWidth="1.6" strokeLinecap="round" className="stroke-lane-grass" />
          <path d={STONES.map(([x, y]) => `M${x} ${y}h.01m6 3h.01`).join("")} strokeWidth="5" strokeLinecap="round" className="stroke-lane-edge" />
          {SPOTS.map((s) => <RoadThing key={s.kind} {...s} />)}
        </>
      )}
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
  // Lower rows on phones and in short windows, so the page fits without scrolling.
  const row = "flex min-h-13 w-full items-center gap-4 px-4 py-1.5 text-left hover:bg-stone-50 sm:px-5 md:[@media(min-height:761px)]:min-h-16 md:[@media(min-height:761px)]:py-3";
  const icon = "h-5 w-5 shrink-0 text-stone-500";
  const arrow = <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />;
  return (
    <>
    {/* Little on this page, so the space around it gets a road with things beside it. Nothing here moves (owner, 27 Dec 2026). */}
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [&_.moves]:animate-none!">
      <div className="akun-sky absolute inset-0" />
      <Road />
      <NightSky toggle={false} glow={false} />
    </div>
    <div className="relative z-10 max-w-xl space-y-4 md:[@media(min-height:761px)]:space-y-6">
      <PageHeader pic="person" title={t("Akun saya", "My account")} />
      <div className="slab flex items-center gap-4 rounded-2xl bg-white px-5 py-3 md:[@media(min-height:761px)]:py-5">
        <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-xl font-bold text-on-gold">
          {profile.fullName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-stone-900">{profile.fullName}</p>
          <p className="text-sm text-stone-600">{owner ? t("Pemilik", "Owner") : t(...roleName(profile.staffRole))}</p>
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
                <span className="block text-sm text-stone-600">{t("Yang menunggu akses, dan sakelar hapus akun", "Who waits for access, and the account deletion switch")}</span>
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
              {plan && plan.plan !== "free" && <PlanTag plan={plan.plan} size="md" />}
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
        {!owner && (
          <li>
            <Link href="/alat" className={row}>
              <Presentation className={icon} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-stone-900">{t("Poster, alat & panduan", "Posters, tools & guides")}</span>
                <span className="block text-sm text-stone-600">{t("Cetak tanda dan aturan untuk gedung", "Print signs and rules for the building")}</span>
              </span>
              {arrow}
            </Link>
          </li>
        )}
        <InstallApp className={row} icon={icon} />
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
        <li className="flex items-center">
          <div className="min-w-0 flex-1">
          <LogoutButton className={row}>
            <LogOut className={icon} aria-hidden="true" />
            <span className="flex-1 font-medium text-stone-900">{t("Keluar", "Log out")}</span>
          </LogoutButton>
          </div>
          {owner && !plan?.kozin && (plan?.close_open || plan?.closing_on) && <Link href="/akun/hapus" className="key key-plain key-small mr-4 inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 text-sm font-semibold sm:mr-5">{t("Hapus akun", "Delete account")}</Link>}
        </li>
      </ul>
    </div>
    </>
  );
}
