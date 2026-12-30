import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Every path except static files, images the public pitch deck and the app manifest.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest$|kozin-pitch-deck.pdf$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
