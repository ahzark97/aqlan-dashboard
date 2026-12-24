import { cookies } from "next/headers";
import { PREVIEW_COOKIE, previewCodeOk } from "@/lib/signup";

// The owner's private way into sign-up before it opens (src/lib/signup.ts).
// A wrong code looks the same as no code: "sign-up opens soon".
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (previewCodeOk(code)) {
    (await cookies()).set(PREVIEW_COOKIE, code, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86_400 });
  }
  return new Response(null, { status: 303, headers: { Location: "/daftar", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" } });
}
