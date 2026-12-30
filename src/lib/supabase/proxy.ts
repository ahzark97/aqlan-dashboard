import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseKey, supabaseUrl } from "./env";

// /api/alerts is called by the scheduler and checks its own secret.
// /daftar is sign-up, /gabung a staff invite, /kontrak a contract to sign, /lapor a tenant's report (all by secret link). /landing is the public intro page, /privasi and /ketentuan the privacy
// policy and terms. /api/midtrans checks Midtrans' signature or the job's secret. robots.txt and sitemap.xml are for Google.
// The free guides (src/lib/guides.ts) are open to everyone too.
const PUBLIC_PATHS = ["/login", "/daftar", "/gabung", "/kontrak", "/lapor", "/landing", "/privasi", "/ketentuan", "/pengembalian-dana", "/kebijakan-editorial", "/poster-kos", "/kwitansi-kos", "/teks-iklan-kos", "/kalkulator-kos", "/contoh-kontrak-kos", "/cara-menagih-sewa-kos", "/api/alerts", "/api/midtrans", "/robots.txt", "/sitemap.xml"];

// Runs before every page: refreshes the login session cookie and sends
// logged-out visitors to /login. Follows Supabase's Next.js SSR guide.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value),
        );
      },
    },
  });

  // Do not put code between createServerClient and getClaims():
  // getClaims() verifies the token and keeps the session alive.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  // Logged-out visitors to the home page get the intro page, at the same URL.
  // The installed app (?app, lib/manifest.ts) goes to the login page.
  if (!isLoggedIn && path === "/" && request.nextUrl.searchParams.has("app")) return redirectKeepingCookies(request, supabaseResponse, "/login");
  if (!isLoggedIn && path === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/landing";
    const response = NextResponse.rewrite(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }
  if (!isLoggedIn && !isPublic) {
    return redirectKeepingCookies(request, supabaseResponse, "/login");
  }
  if (isLoggedIn && path === "/login") {
    return redirectKeepingCookies(request, supabaseResponse, "/");
  }

  return supabaseResponse;
}

// A new response must carry the refreshed cookies and cache headers,
// otherwise the user is signed out on the next request.
function redirectKeepingCookies(
  request: NextRequest,
  supabaseResponse: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const response = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = supabaseResponse.headers.get(header);
    if (value) response.headers.set(header, value);
  }
  return response;
}
