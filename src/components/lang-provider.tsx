"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { makeT, type Lang } from "@/lib/i18n-shared";

const LangContext = createContext<Lang>("id");
// null while the page streams in: show only what every role may see.
const RoleContext = createContext<"owner" | "staff" | null>(null);
const FinanceContext = createContext(false);

export function LangProvider({
  lang,
  role = null,
  finance = false,
  children,
}: {
  lang: Lang;
  role?: "owner" | "staff" | null;
  finance?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <LangContext.Provider value={lang}>
      <RoleContext.Provider value={role}>
        <FinanceContext.Provider value={finance}>{children}</FinanceContext.Provider>
      </RoleContext.Provider>
    </LangContext.Provider>
  );
}

export function useLang(): Lang {
  return useContext(LangContext);
}

export function useT() {
  return makeT(useContext(LangContext));
}

// True for owners, and for staff the owner lets see the money.
export function useSeesMoney(): boolean {
  return useContext(FinanceContext);
}

// True only for owners.
export function useIsOwner(): boolean {
  return useContext(RoleContext) === "owner";
}
