import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { BottomBar, BottomNav, MenuList, Nav } from "./nav";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { AccountGate, KosName, PropertySlot, UserBadge } from "./account";
import { FeatureTip } from "./feature-tip";
import { TapFeedback } from "@/components/tap-feedback";
import { WithLang } from "@/components/with-lang";

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat / Loading">
      <span aria-hidden="true" className="load-bar" />
      <span aria-hidden="true" className="load-ring left-1/2 top-[45%]" />
      <div className="h-8 w-52 animate-pulse rounded-lg bg-stone-200" />
      <div className="h-36 animate-pulse rounded-2xl bg-stone-200/70" />
      <div className="h-24 animate-pulse rounded-2xl bg-stone-200/70" />
    </div>
  );
}

// The frame: a floating teal menu on computers; on phones a slim header in the
// page's own colour and a floating menu bar at the bottom.
// The menu and logo load instantly; anything that reads the login session
// streams in behind <Suspense> (required by Cache Components).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="in-app flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="menu-frame sticky top-0 z-20 bg-app-bar/85 backdrop-blur-md md:top-3 md:my-3 md:ml-3 md:flex md:h-[calc(100dvh-1.5rem)] md:w-66 md:shrink-0 md:flex-col md:rounded-3xl md:bg-chrome md:ring-1 md:ring-snow/10">
        <div className="flex items-center justify-between gap-3 px-4 py-2 md:px-6 md:pb-5 md:pt-6 md:[@media(max-height:800px)]:pb-3 md:[@media(max-height:800px)]:pt-4 md:[@media(max-height:700px)]:pb-1.5">
          <Link href="/" aria-label="Kozin, Dashboard" className="rounded-xl">
            <Logo
              tone="auto"
              subtitle={
                <Suspense fallback={<span className="opacity-0">.</span>}>
                  <KosName />
                </Suspense>
              }
            />
          </Link>
          <div className="mr-auto md:mr-0">
            <Suspense fallback={null}>
              <WithLang>
                <PropertySlot />
              </WithLang>
            </Suspense>
          </div>
          <div className="md:hidden">
            <Suspense fallback={<div className="h-8 w-24" />}>
              <WithLang>
                <UserBadge place="phone" />
              </WithLang>
            </Suspense>
          </div>
        </div>
        <div className="hidden md:block no-scrollbar md:min-h-0 md:flex-1 md:overflow-y-auto md:px-3 md:pb-3">
          <Suspense fallback={<MenuList pathname={null} />}>
            <WithLang>
              <Nav />
            </WithLang>
          </Suspense>
        </div>
        <div className="hidden p-3 md:block [@media(max-height:700px)]:p-2">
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
          <TapFeedback />
          <FeatureTip />
        </WithLang>
      </Suspense>

      <main className="w-full min-w-0 flex-1 px-4 pb-32 pt-4 md:px-8 md:py-9 lg:px-10">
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
