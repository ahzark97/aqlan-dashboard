import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n";
import { LangProvider } from "./lang-provider";

// Reads the saved language (a cookie, so request-time: keep inside <Suspense>)
// and hands it to the client components below.
export async function WithLang({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return <LangProvider lang={lang}>{children}</LangProvider>;
}
