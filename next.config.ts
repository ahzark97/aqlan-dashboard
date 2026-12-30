import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// What the browser may do on our pages. Scripts only from Kozin itself, the
// landing page's visitor counter and Midtrans' payment window, so an injected
// ad or tracker from elsewhere doesn't load; and no other site can show Kozin
// inside its own page to trick people into tapping.
const dev = process.env.NODE_ENV === "development";
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: [
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://static.cloudflareinsights.com https://*.midtrans.com https://*.gtflabs.io`,
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    inlineCss: true,
    // Tenant documents are uploaded through a Server Action. Photos are shrunk
    // in the browser first (about 0.3–1 MB each), so this leaves headroom.
    serverActions: { bodySizeLimit: "8mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Source maps (readable stack traces) upload only when SENTRY_AUTH_TOKEN,
// SENTRY_ORG and SENTRY_PROJECT are set in Netlify; without them the build
// still works and errors are still reported.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
