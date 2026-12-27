import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// A task's photo (?selesai=1: the one taken when it was done). The database
// only gives it to people of the same kos.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  const none = new Response(null, { status: 404 });
  if (!user.profile || !/^[0-9a-f-]{36}$/i.test(id)) return none;
  const column = req.nextUrl.searchParams.has("selesai") ? "done_photo" : "photo";
  const { data } = await (await createClient()).from("tasks").select(column).eq("id", id).maybeSingle();
  const text = (data as Record<string, string | null> | null)?.[column];
  if (!text) return none;
  return new Response(new Uint8Array(Buffer.from(text, "base64")), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
