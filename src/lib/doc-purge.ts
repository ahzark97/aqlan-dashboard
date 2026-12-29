import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayJakarta } from "@/lib/invoices";

export type PurgeItem = { tenant_id: string; tenant_name: string; room_code: string | null; moved_out: string; purge_on: string; files: number };
export type PurgeLog = { tenant_name: string; room_code: string | null; files: number; purged_at: string };

// Owner only (the private bucket allows nothing else). Deletes the ID photos
// of tenants who moved out 3 months ago or more, and logs each deletion.
// Runs when an owner opens the Dashboard; the daily email warns a week ahead.
// The same rule also runs every night for all kos: supabase/functions/doc-purge.
export async function purgeDueDocuments(supabase: SupabaseClient): Promise<{ soon: PurgeItem[]; done: PurgeLog[] }> {
  const today = todayJakarta();
  const { data: schedule } = await supabase.rpc("doc_purge_schedule");
  const items = (schedule ?? []) as PurgeItem[];

  for (const p of items.filter((i) => i.purge_on <= today)) {
    const { data: docs } = await supabase.from("tenant_documents").select("id, storage_path").eq("tenant_id", p.tenant_id);
    if (!docs?.length) continue;
    // Files first; a record is only removed once its file is gone.
    const { data: removed, error } = await supabase.storage.from("tenant-docs").remove(docs.map((d) => d.storage_path));
    if (error) continue;
    const gone = new Set((removed ?? []).map((f) => f.name));
    const ids = docs.filter((d) => gone.has(d.storage_path)).map((d) => d.id);
    if (!ids.length) continue;
    await supabase.from("tenant_documents").delete().in("id", ids);
    await supabase.from("doc_purge_log").insert({
      tenant_id: p.tenant_id,
      tenant_name: p.tenant_name,
      room_code: p.room_code,
      moved_out: p.moved_out,
      files: ids.length,
    });
  }

  // ID photos of guests who rented by the day (0095), three months after they left.
  const [y, m, d] = today.split("-").map(Number), old = new Date(Date.UTC(y, m - 4, d)).toISOString().slice(0, 10);
  const { data: guests } = await supabase.from("day_rents").select("id, ktp_path, start_date, days").not("ktp_path", "is", null).lte("start_date", old).limit(50);
  for (const g of (guests ?? []) as { id: string; ktp_path: string; start_date: string; days: number }[]) {
    if (new Date(Date.parse(g.start_date + "T00:00:00Z") + g.days * 864e5).toISOString().slice(0, 10) > old) continue;
    const { data: gone } = await supabase.storage.from("tenant-docs").remove([g.ktp_path]);
    if (gone?.length) await supabase.rpc("forget_day_ktp", { p_id: g.id });
  }

  const weekAhead = new Date(Date.parse(today + "T00:00:00Z") + 7 * 864e5).toISOString().slice(0, 10);
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const { data: done } = await supabase
    .from("doc_purge_log")
    .select("tenant_name, room_code, files, purged_at")
    .gte("purged_at", since)
    .order("purged_at", { ascending: false });
  return {
    soon: items.filter((i) => i.purge_on > today && i.purge_on <= weekAhead).sort((a, b) => a.purge_on.localeCompare(b.purge_on)),
    done: (done ?? []) as PurgeLog[],
  };
}
