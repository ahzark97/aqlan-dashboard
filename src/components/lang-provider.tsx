"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { HOUSE_COOKIE, makeT, type Lang } from "@/lib/i18n-shared";

const LangContext = createContext<Lang>("id");
// null while the page streams in: show only what every role may see.
const RoleContext = createContext<"owner" | "staff" | null>(null);
// The daily work: owner or admin. And who may open the reports.
const ManagesContext = createContext(false);
const ReportsContext = createContext(false);
const HouseContext = createContext(false);
const FinanceContext = createContext(false);
// Signed in without access to any kos: every page only explains that.
const BlockedContext = createContext(false);
// Signed up and still waiting for access (migration 0072).
const WaitingContext = createContext(false);
// On the Free plan: what comes with Pro gets a tag.
const FreeContext = createContext(false);
// The owner's paid plan, for the mark beside "Akun saya"; null for staff and Free.
const PlanContext = createContext<"pro" | "juragan" | null>(null);

export function LangProvider({
  lang,
  role = null,
  manages = role === "owner",
  reports = role === "owner",
  finance = false,
  blocked = false,
  waiting = false,
  free = false,
  plan = null,
  house,
  children,
}: {
  lang: Lang;
  role?: "owner" | "staff" | null;
  manages?: boolean;
  reports?: boolean;
  finance?: boolean;
  blocked?: boolean;
  waiting?: boolean;
  free?: boolean;
  plan?: "pro" | "juragan" | null;
  // Whole houses instead of rooms. Left out on public pages.
  house?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Pages made on the server read the cookie; right after the choice changes
  // (or another person signs in) it is behind once: fix it and ask again.
  const router = useRouter();
  useEffect(() => {
    if (house === undefined || document.cookie.split("; ").includes(`${HOUSE_COOKIE}=1`) === house) return;
    document.cookie = `${HOUSE_COOKIE}=${house ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [house, router]);
  return (
    <HouseContext.Provider value={house ?? false}>
    <LangContext.Provider value={lang}>
      <RoleContext.Provider value={role}>
        <ManagesContext.Provider value={manages}><ReportsContext.Provider value={reports}><FinanceContext.Provider value={finance}>
          <BlockedContext.Provider value={blocked}>
            <WaitingContext.Provider value={waiting}><FreeContext.Provider value={free}><PlanContext.Provider value={plan}>{children}</PlanContext.Provider></FreeContext.Provider></WaitingContext.Provider>
          </BlockedContext.Provider>
        </FinanceContext.Provider></ReportsContext.Provider></ManagesContext.Provider>
      </RoleContext.Provider>
    </LangContext.Provider>
    </HouseContext.Provider>
  );
}

export function useLang(): Lang {
  return useContext(LangContext);
}

export function useT() {
  return makeT(useContext(LangContext), useContext(HouseContext));
}

export const useHouse = () => useContext(HouseContext);

// True for owners, and for staff the owner lets see the money.
export function useSeesMoney(): boolean {
  return useContext(FinanceContext);
}

export function useBlocked(): boolean {
  return useContext(BlockedContext);
}

export const useWaiting = () => useContext(WaitingContext);

export const useFree = () => useContext(FreeContext);
export const usePlan = () => useContext(PlanContext);

// True for owners and admins.
export const useManages = () => useContext(ManagesContext);
export const useSeesReports = () => useContext(ReportsContext);

// True only for owners.
export function useIsOwner(): boolean {
  return useContext(RoleContext) === "owner";
}
