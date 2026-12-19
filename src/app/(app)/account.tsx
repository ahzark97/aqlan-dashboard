import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
      >
        Keluar
      </button>
    </form>
  );
}

// Name + logout in the header. Reads the session, so it sits behind <Suspense>.
export async function UserBadge() {
  const user = await getCurrentUser();
  const name = user.profile?.fullName ?? user.email ?? "Pengguna";
  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-40 truncate text-sm text-stone-600 sm:inline">{name}</span>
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
