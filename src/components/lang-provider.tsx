"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { makeT, type Lang } from "@/lib/i18n-shared";

const LangContext = createContext<Lang>("id");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
  return useContext(LangContext);
}

export function useT() {
  return makeT(useContext(LangContext));
}
