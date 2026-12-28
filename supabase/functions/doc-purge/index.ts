// Deletes the ID photos of tenants who moved out 3 months ago or more, every
// day, whether or not an owner opens the Dashboard (migration 0076).
//
// It runs in Supabase, not in the app, because it needs the secret key:
// Supabase gives that to its own functions, so it never leaves Supabase.
// Called by netlify/functions/doc-purge.mts with ALERT_SECRET, which the
// database checks. ?dry=1 only counts, also when the switch is on. The answer
// holds numbers only.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { runPurge } from "./purge.ts";

function secretKey(): string {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  return keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

Deno.serve(async (req: Request) => {
  const secret = req.headers.get("x-alert-secret");
  if (req.method !== "POST" || !secret) return new Response("Unauthorized", { status: 401 });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false } });
    const result = await runPurge(
      {
        rpc: (fn, args) => supabase.rpc(fn, args),
        remove: (paths) => supabase.storage.from("tenant-docs").remove(paths),
      },
      secret,
      { dry: new URL(req.url).searchParams.get("dry") === "1" },
    );
    return Response.json(result, { status: result.failed ? 502 : 200 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    if (message === "Not allowed") return new Response("Unauthorized", { status: 401 });
    console.error("doc-purge:", message);
    return Response.json({ error: "failed" }, { status: 500 });
  }
});
