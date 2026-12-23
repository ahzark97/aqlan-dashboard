// Server and edge Sentry, loaded once when the server starts.
import * as Sentry from "@sentry/nextjs";
import { sharedOptions } from "@/lib/sentry-options";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(sharedOptions);
  }
}

// Errors thrown while rendering pages and in Server Actions.
export const onRequestError = Sentry.captureRequestError;
