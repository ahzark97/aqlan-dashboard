import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { supabaseKey, supabaseUrl } from "./env";

// Supabase client for Server Components, Server Actions and Route Handlers.
// Create a new one per request; it reads the user's session from cookies.
export async function createClient() {
  const cookieStore = await cookies();
  // supabase-js reads the clock (Date.now) to check token expiry. With Cache
  // Components + Partial Prefetching, cookies() can resolve during a prefetch
  // prerender, so tell Next.js that request-time work follows. Resolves
  // immediately during real requests.
  await io();

  return createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, which can't write cookies.
          // Safe to ignore: proxy.ts refreshes the session on every request.
        }
      },
    },
  });
}
