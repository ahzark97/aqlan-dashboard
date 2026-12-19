import { Suspense } from "react";
import Link from "next/link";
import { Nav } from "./nav";
import { AccountGate, UserBadge } from "./account";

function PageSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat">
      <div className="h-7 w-48 animate-pulse rounded bg-stone-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-stone-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-stone-200" />
    </div>
  );
}

// The header and menu are static and load instantly. Everything that reads
// the login session streams in behind <Suspense> (required by Cache Components).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 backdrop-blur md:static">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="leading-tight">
            <span className="block text-[11px] font-semibold uppercase tracking-widest text-emerald-700">
              Kost Aqlan
            </span>
            <span className="block text-base font-bold">Aqlan Residence</span>
          </Link>
          <Suspense fallback={<div className="h-8 w-16" />}>
            <UserBadge />
          </Suspense>
        </div>
        <div className="md:hidden">
          <Nav />
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-56 shrink-0 border-r border-stone-200 bg-white p-3 md:block">
          <Nav />
        </aside>
        <main className="w-full min-w-0 flex-1 px-4 py-6 md:px-8">
          <div className="mx-auto max-w-4xl">
            <Suspense fallback={<PageSkeleton />}>
              <AccountGate>{children}</AccountGate>
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
