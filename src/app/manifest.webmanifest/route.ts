import type { NextRequest } from "next/server";
import { manifest } from "@/lib/manifest";
import { SHOWN_COOKIE } from "@/lib/theme";

// Not kept anywhere: the answer depends on the theme this browser shows.
export function GET(req: NextRequest) {
  return new Response(JSON.stringify(manifest(req.cookies.get(SHOWN_COOKIE)?.value)), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}
