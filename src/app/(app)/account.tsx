import type { ReactNode } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";

// Log out sits away from the everyday controls (it used to be next to the
// language switch in the phone header, an easy mis-tap): at the bottom of
// the computer sidebar, and at the bottom of the phone's "Lainnya" menu.
function LogoutRow({ label }: { label: string }) {
  return (
    <form action={logout} className="flex-1">
      <button
        type="submit"
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-chrome-ink/80 ring-1 ring-snow/15 hover:bg-snow/10 hover:text-snow"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 16l4-4-4-4M14 12H4" />
        </svg>
        {label}
      </button>
    </form>
  );
}

// "phone": only the language switch in the slim top bar (theme and Log out
// are in the "Lainnya" menu). "sidebar": name, switches, then Log out.
// Reads the session, so it sits behind <Suspense>.
export async function UserBadge({ place }: { place: "phone" | "sidebar" }) {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (place === "phone") return <LangSwitch />;
  const name = user.profile?.fullName ?? user.email ?? t("Pengguna", "User");
  return (
    <div className="space-y-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-on-gold"
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-cream">{name}</span>
      </div>
      <div className="flex items-center gap-2">
        <ThemeSwitch />
        <LangSwitch />
      </div>
      <div className="flex gap-2 border-t border-snow/10 pt-3">
        <Link
          href="/login/atur-sandi"
          title={t("Ganti kata sandi", "Change password")}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-chrome-ink/80 ring-1 ring-snow/15 hover:bg-snow/10 hover:text-snow"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          {t("Sandi", "Password")}
        </Link>
        <LogoutRow label={t("Keluar", "Log out")} />
      </div>
    </div>
  );
}

// Lets the page through only for accounts the owner has activated
// (a row in public.profiles). Everyone else sees an explanation.
export async function AccountGate({ children }: { children: ReactNode }) {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (!user.profile) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-gold-200 bg-gold-50 p-6 text-stone-900">
        <h1 className="text-lg font-semibold">{t("Akun belum diaktifkan", "Account not activated yet")}</h1>
        <p className="mt-2 text-sm">
          {t("Anda sudah masuk sebagai", "You are signed in as")} <strong>{user.email}</strong>
          {t(
            ", tetapi akun ini belum diberi akses oleh pemilik. Minta pemilik menambahkan akun ini, lalu muat ulang halaman.",
            ", but the owner hasn't given this account access yet. Ask the owner to add it, then reload the page.",
          )}
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

// The kos name under the Kozin logo, set by the owner in Pengaturan.
export async function KosName() {
  const supabase = await createClient();
  const { data } = await supabase.from("property_settings").select("property_name").maybeSingle();
  return <>{data?.property_name ?? "Kozin"}</>;
}
