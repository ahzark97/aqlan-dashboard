import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { BottomBar, BottomNav, MenuList, Nav } from "./nav";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { AccountGate, KosName, UserBadge } from "./account";
import { WithLang } from "@/components/with-lang";

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat / Loading">
      <div className="h-8 w-52 animate-pulse rounded-lg bg-stone-200" />
      <div className="h-36 animate-pulse rounded-2xl bg-stone-200/70" />
      <div className="h-24 animate-pulse rounded-2xl bg-stone-200/70" />
    </div>
  );
}

// Teal brand rail: a slim header plus a bottom menu bar on phones, a
// full-height sidebar on computers.
// The menu and logo load instantly; anything that reads the login session
// streams in behind <Suspense> (required by Cache Components).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="in-app flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="sticky top-0 z-20 bg-chrome md:flex md:h-screen md:w-72 md:shrink-0 md:flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-2 md:px-6 md:pb-6 md:pt-7">
          <Link href="/" aria-label="Kozin, Dashboard" className="rounded-xl">
            <Logo
              tone="light"
              subtitle={
                <Suspense fallback={<span className="opacity-0">.</span>}>
                  <KosName />
                </Suspense>
              }
            />
          </Link>
          <div className="md:hidden">
            <Suspense fallback={<div className="h-8 w-24" />}>
              <WithLang>
                <UserBadge place="phone" />
              </WithLang>
            </Suspense>
          </div>
        </div>
        <div className="hidden md:block no-scrollbar md:min-h-0 md:flex-1 md:overflow-y-auto md:px-4 md:pb-4">
          <Suspense fallback={<MenuList pathname={null} />}>
            <WithLang>
              <Nav />
            </WithLang>
          </Suspense>
        </div>
        <div className="hidden p-4 md:block">
          <Suspense fallback={<div className="h-8" />}>
            <WithLang>
              <UserBadge place="sidebar" />
            </WithLang>
          </Suspense>
        </div>
      </aside>

      <Suspense fallback={<BottomBar pathname={null} />}>
        <WithLang>
          <BottomNav />
          <ScrollToHash />
        </WithLang>
      </Suspense>

      <main className="w-full min-w-0 flex-1 px-4 pb-28 pt-6 md:px-10 md:py-10">
        <div className="mx-auto max-w-5xl">
          <Suspense fallback={<PageSkeleton />}>
            <WithLang>
              <AccountGate>{children}</AccountGate>
            </WithLang>
          </Suspense>
        </div>
      </main>
    </div>
  );
}
