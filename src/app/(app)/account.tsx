import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";

export function LogoutButton({ label }: { label: string }) {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-chrome-ink/80 ring-1 ring-snow/15 hover:bg-snow/10 hover:text-snow"
      >
        {label}
      </button>
    </form>
  );
}

// Name + logout, shown on teal (mobile header, bottom of the desktop sidebar).
// Reads the session, so it sits behind <Suspense>.
export async function UserBadge() {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  const name = user.profile?.fullName ?? user.email ?? t("Pengguna", "User");
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="hidden h-8 w-8 shrink-0 place-items-center rounded-full bg-gold-500 md:grid font-display text-sm font-bold text-on-gold"
      >
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <span className="hidden min-w-0 flex-1 truncate text-sm font-medium text-cream md:block">{name}</span>
      <span className="hidden md:contents">
        <ThemeSwitch />
      </span>
      <LangSwitch />
      <LogoutButton label={t("Keluar", "Log out")} />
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

// The kos name under the Kosmik logo, set by the owner in Pengaturan.
export async function KosName() {
  const supabase = await createClient();
  const { data } = await supabase.from("property_settings").select("property_name").maybeSingle();
  return <>{data?.property_name ?? "Kosmik"}</>;
}
