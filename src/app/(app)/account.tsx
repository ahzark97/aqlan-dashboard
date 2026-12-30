import { roleName } from "@/lib/staff-roles";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { sources, getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { LogoutButton } from "@/components/logout-button";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { signupAllowed } from "@/lib/signup";
import { AccountFace } from "./account-face";
import { WaitGate } from "./waiting";
import { PageProperty, PropertySwitch } from "./property-switch";
import { PlanNotice } from "./plan-notice";
import { PlanTag } from "@/components/plan-tag";
import { paidPlan } from "@/lib/plan";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";

// Log out sits away from the everyday controls (it used to be next to the
// language switch in the phone header, an easy mis-tap): at the bottom of
// the computer sidebar, and at the bottom of the phone's "Lainnya" menu.
// The account card at the bottom of the computer sidebar: who is signed in,
// (opens /akun: plan, password) with log-out on the same row, and the
// theme and language switches underneath. Log out is still away from the
// everyday controls (it used to sit next to the language switch on phones).
// "phone": only the language switch in the slim top bar (theme, password and
// Log out are in the "Lainnya" menu). Reads the session, so it sits behind <Suspense>.
export async function UserBadge({ place }: { place: "phone" | "sidebar" }) {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (place === "phone") return <LangSwitch tone="dark" />;
  const name = user.profile?.fullName ?? user.email ?? t("Pengguna", "User");
  const role = user.profile?.role === "owner" ? t("Pemilik", "Owner") : t(...roleName(user.profile?.staffRole));
  const plan = paidPlan(user);
  const iconBtn = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-chrome-ink/70 hover:bg-snow/10 hover:text-snow";
  return (
    <div className="rounded-2xl bg-snow/5 p-3 ring-1 ring-snow/10 [@media(max-height:760px)]:p-2">
      <div className="flex items-center gap-3">
        <Link href="/akun" data-menu="/akun" title={t("Akun saya", "My account")} className="-m-1 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-snow/10">
          <AccountFace size="small" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-cream">{name}</span>
            <span className="mt-0.5 flex items-center gap-2 text-xs text-chrome-ink/60">{role}{plan && <PlanTag plan={plan} />}</span>
          </span>
        </Link>
        <LogoutButton title={t("Keluar", "Log out")} className={iconBtn}><LogOut className="h-[18px] w-[18px]" aria-hidden="true" /></LogoutButton>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-snow/10 pt-3 [@media(max-height:760px)]:mt-1.5 [@media(max-height:760px)]:pt-1.5">
        <ThemeSwitch />
        <LangSwitch />
      </div>
    </div>
  );
}

// These accounts have no menu, so log-out sits in the message itself.
function LogoutHere({ label }: { label: string }) {
  return (
    <form action={logout} className="mt-4">
      <button type="submit" className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold">
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    </form>
  );
}

// Lets the page through only for accounts the owner has activated
// (a row in public.profiles). Everyone else sees an explanation.
export async function AccountGate({ children }: { children: ReactNode }) {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (!user.profile) {
    if (user.elsewhere) {
      return (
        <div className="mx-auto max-w-md rounded-2xl border border-gold-200 bg-gold-50 p-6 text-stone-900">
          <h1 className="text-lg">{t("Properti ini tidak bisa dibuka lagi", "You can't open this property any more")}</h1>
          <p className="mt-2 text-sm">{t("Akses Anda ke properti ini sudah dihentikan, atau propertinya sudah dihapus.", "Your access to this property was stopped, or the property was deleted.")}</p>
          {/* a whole new page on purpose: this tab still says it shows the old property */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/properti/awal" className="key key-teal key-small mt-4 inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold">{t("Buka properti lain", "Open another property")}</a>
        </div>
      );
    }
    if (user.removed) {
      return (
        <div className="mx-auto max-w-md rounded-2xl border border-gold-200 bg-gold-50 p-6 text-stone-900">
          <h1 className="text-lg">{t("Akses Anda dihentikan", "Your access has been stopped")}</h1>
          <p className="mt-2 text-sm">{t("Pemilik kos menghentikan akses akun ini. Hubungi pemilik kos kalau ini keliru.", "The kos owner stopped this account's access. Contact them if this is a mistake.")}</p>
          <LogoutHere label={t("Keluar", "Log out")} />
        </div>
      );
    }
    if (await signupAllowed()) redirect("/mulai"); // signed up, no kos yet
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-gold-200 bg-gold-50 p-6 text-stone-900">
        <h1 className="text-lg">{t("Akun belum diaktifkan", "Account not activated yet")}</h1>
        <p className="mt-2 text-sm">
          {t("Anda sudah masuk sebagai", "You are signed in as")} <strong>{user.email}</strong>
          {t(
            ", tetapi akun ini belum diberi akses oleh pemilik. Minta pemilik menambahkan akun ini, lalu muat ulang halaman.",
            ", but the owner hasn't given this account access yet. Ask the owner to add it, then reload the page.",
          )}
        </p>
        <LogoutHere label={t("Keluar", "Log out")} />
      </div>
    );
  }
  return (
    <>
      <PlanNotice user={user} />
      {user.plan?.waiting ? <WaitGate>{children}</WaitGate> : children}
    </>
  );
}

// Beside the logo: which property, and one tap to another. Only for who has
// more than one, or may add one.
export async function PropertySlot() {
  const { places, mayAdd, plan, profile } = await getCurrentUser();
  if (!plan || !profile || (places.length < 2 && !mayAdd)) return null;
  return (
    <>
      <PageProperty id={plan.property} house={plan.category === "kontrakan"} />
      <PropertySwitch places={places} here={plan.property} mayAdd={mayAdd} />
    </>
  );
}

// The kos name under the Kozin logo, set by the owner in Pengaturan.
export async function KosName() {
  const supabase = await createClient();
  const src = await sources();
  const { data } = await supabase.from(src.kos).select("property_name").maybeSingle();
  return <>{data?.property_name ?? "Kozin"}</>;
}
