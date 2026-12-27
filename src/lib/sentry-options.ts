// Shared Sentry settings for the browser, server and edge. Kozin holds tenant
// personal data (names, phones, KTP photos), so Sentry gets as little as
// possible: no Session Replay, no IP/cookies/headers, no request bodies.
import type { ErrorEvent } from "@sentry/nextjs";

// The DSN is public by design (it ships in browser code); it only lets
// something send errors to this project, not read them.
export const SENTRY_DSN =
  "https://030d9bcf925e0548c1024ee3ef660b44@o4512648487436288.ingest.de.sentry.io/4512648504541264";

export function scrub(event: ErrorEvent): ErrorEvent | null {
  // Never send who was signed in, request bodies, cookies or query strings.
  delete event.user;
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.query_string;
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  return withoutCodes(event);
}

// Invite and contract links carry a secret code; it can also sit in the trail
// of visited pages or in timing data.
function withoutCodes<E>(event: E): E {
  return JSON.parse(JSON.stringify(event).replace(/kode=[0-9a-f]{64}/g, "kode=-")) as E;
}

export const sharedOptions = {
  dsn: SENTRY_DSN,
  // Only report from the live site, not from `npm run dev` on this computer.
  enabled: process.env.NODE_ENV === "production",
  sendDefaultPii: false,
  // 10% of page loads get timing data; errors are always sent.
  tracesSampleRate: 0.1,
  beforeSend: scrub,
  beforeSendSpan: withoutCodes,
};
