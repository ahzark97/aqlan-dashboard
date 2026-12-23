// Browser-side Sentry. No Replay integration on purpose: it would record
// screens showing tenant names, phone numbers and KTP photos.
import * as Sentry from "@sentry/nextjs";
import { sharedOptions } from "@/lib/sentry-options";

Sentry.init({
  ...sharedOptions,
  // Console logs can contain tenant data; keep only clicks/navigation crumbs.
  beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : crumb),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
