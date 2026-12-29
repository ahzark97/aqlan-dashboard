// Browser-side Sentry. No Replay integration on purpose: it would record
// screens showing tenant names, phone numbers and KTP photos.
//
// It is a third of the app's scripts, so it comes after the page itself is
// there. What goes wrong before that is kept, and brings it in at once.
import { sharedOptions } from "@/lib/sentry-options";

type Sentry = typeof import("@sentry/nextjs");
let ready: Promise<Sentry> | null = null, sentry: Sentry | null = null;
const early: unknown[] = [];

function load(): Promise<Sentry> {
  return (ready ??= import("@sentry/nextjs").then((s) => {
    s.init({
      ...sharedOptions,
      // Console logs can contain tenant data; keep only clicks/navigation crumbs.
      beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : crumb),
    });
    removeEventListener("error", onError);
    removeEventListener("unhandledrejection", onRejection);
    for (const e of early.splice(0)) s.captureException(e);
    return (sentry = s);
  }));
}
const keep = (e: unknown) => { if (early.length < 10) early.push(e); load().catch(() => {}); };
const onError = (e: ErrorEvent) => { if (e.error) keep(e.error); };
const onRejection = (e: PromiseRejectionEvent) => keep(e.reason);

if (process.env.NODE_ENV === "production") {
  addEventListener("error", onError);
  addEventListener("unhandledrejection", onRejection);
  const soon = () => setTimeout(() => load().catch(() => {}), 3000);
  // A phone with little memory only gets it once something did go wrong: reading
  // it in would freeze the page for almost half a second.
  const small = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  if (small) { /* onError and onRejection bring it in */ }
  else if (document.readyState === "complete") soon();
  else addEventListener("load", soon, { once: true });
}

export const onRouterTransitionStart: Sentry["captureRouterTransitionStart"] = (...args) => sentry?.captureRouterTransitionStart(...args);
