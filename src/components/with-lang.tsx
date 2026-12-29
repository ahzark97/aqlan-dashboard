import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { paidPlan, planHas } from "@/lib/plan";
import { LangProvider } from "./lang-provider";

// Reads the saved language (a cookie, so request-time: keep inside <Suspense>)
// and the person's role, and hands both to the client components below.
export async function WithLang({ children }: { children: ReactNode }) {
  const [lang, user] = await Promise.all([getLang(), getCurrentUser()]);
  return (
    <LangProvider lang={lang} role={user.profile?.role ?? null} manages={user.profile?.manages ?? false} reports={user.profile?.reports ?? false} finance={user.profile?.finance ?? false} blocked={!user.profile} waiting={user.plan?.waiting === true} free={!planHas(user.plan, "pro")} plan={paidPlan(user)} house={user.plan?.category === "kontrakan"}>
      {children}
    </LangProvider>
  );
}
