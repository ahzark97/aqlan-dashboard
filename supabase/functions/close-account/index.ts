// Deletes accounts whose owner asked for it 14 days ago (migration 0091):
// their files, then every row and login. Only counts while the switch is off.
// It runs in Supabase because it needs the secret key, which never leaves it.
// Called by netlify/functions/close-account.mts with ALERT_SECRET, which the
// database checks. ?dry=1 only counts. The answer holds numbers only.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { runClose } from "./close.ts";

function secretKey(): string {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  return keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

Deno.serve(async (req: Request) => {
  const secret = req.headers.get("x-alert-secret");
  if (req.method !== "POST" || !secret) return new Response("Unauthorized", { status: 401 });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false } });
    const result = await runClose(
      { rpc: (fn, args) => supabase.rpc(fn, args), remove: (bucket, names) => supabase.storage.from(bucket).remove(names) },
      secret,
      { dry: new URL(req.url).searchParams.get("dry") === "1" },
    );
    return Response.json(result, { status: result.failed ? 502 : 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "Not allowed") return new Response("Unauthorized", { status: 401 });
    console.error("close-account:", message);
    return Response.json({ error: "failed" }, { status: 500 });
  }
});
