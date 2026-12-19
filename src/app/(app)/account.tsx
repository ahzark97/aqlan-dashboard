import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="rounded-full px-3 py-1.5 text-sm font-medium text-emerald-100/80 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"
      >
        Keluar
      </button>
    </form>
  );
}

// Name + logout, shown on teal (mobile header, bottom of the desktop sidebar).
// Reads the session, so it sits behind <Suspense>.
export async function UserBadge() {
  const user = await getCurrentUser();
  const name = user.profile?.fullName ?? user.email ?? "Pengguna";
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-sm font-bold text-emerald-950"
      >
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <span className="hidden min-w-0 flex-1 truncate text-sm font-medium text-cream md:block">{name}</span>
      <LogoutButton />
    </div>
  );
}

// Lets the page through only for accounts the owner has activated
// (a row in public.profiles). Everyone else sees an explanation.
export async function AccountGate({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user.profile) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
        <h1 className="text-lg font-semibold">Akun belum diaktifkan</h1>
        <p className="mt-2 text-sm">
          Anda sudah masuk sebagai <strong>{user.email}</strong>, tetapi akun ini belum diberi
          akses oleh pemilik. Minta pemilik menambahkan akun ini, lalu muat ulang halaman.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
