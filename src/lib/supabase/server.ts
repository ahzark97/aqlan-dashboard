import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { PAGE_HEADER, PROPERTY_COOKIE, chosen } from "@/lib/properties";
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

  // Which property (0098). The database gives nothing for one this person
  // doesn't belong to. Nobody has chosen: their first one.
  const kos = chosen((await headers()).get(PAGE_HEADER), cookieStore.get(PROPERTY_COOKIE)?.value);

  return createServerClient(supabaseUrl(), supabaseKey(), {
    ...(kos ? { global: { headers: { "x-kozin-kos": kos } } } : {}),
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
