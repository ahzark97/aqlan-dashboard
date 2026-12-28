// The daily deletion itself, apart from index.ts so tests/doc-purge.test.mjs
// can run it against made-up data.

type Failure = { message: string } | null;
export type PurgeIo = {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: Failure }>;
  remove(paths: string[]): PromiseLike<{ error: Failure }>;
};
type Count = { tenants: number; files: number };
export type PurgeResult = {
  live: boolean; // false: only counted
  due: Count;
  deleted: Count;
  failed: number; // tenants with a photo left behind; tried again next run
  stopped: boolean; // out of time; the rest goes next run
};

export async function runPurge(
  io: PurgeIo,
  secret: string,
  { dry = false, budgetMs = 20_000, now = Date.now }: { dry?: boolean; budgetMs?: number; now?: () => number } = {},
): Promise<PurgeResult> {
  const start = now();
  const ask = async <T>(fn: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await io.rpc(fn, { p_secret: secret, ...args });
    if (error) throw new Error(error.message);
    return data as T;
  };

  const { live, tenants, files } = await ask<Count & { live: boolean }>("doc_purge_count");
  const result: PurgeResult = { live: live && !dry, due: { tenants, files }, deleted: { tenants: 0, files: 0 }, failed: 0, stopped: false };
  if (!result.live) return result;

  const seen: string[] = [];
  for (;;) {
    if (seen.length && now() - start > budgetMs) {
      result.stopped = true;
      return result;
    }
    const next = await ask<{ tenant: string; paths: string[] } | null>("doc_purge_next", { p_skip: seen });
    if (!next) return result;
    seen.push(next.tenant);
    try {
      // Files first; the database then drops only records whose file is gone.
      const { error } = await io.remove(next.paths);
      if (error) throw new Error(error.message);
      const gone = await ask<number>("doc_purge_done", { p_tenant: next.tenant, p_paths: next.paths });
      result.deleted.files += gone;
      if (gone) result.deleted.tenants++;
      if (gone < next.paths.length) result.failed++;
    } catch (e) {
      result.failed++;
      // No names or file paths in the logs.
      console.error("doc-purge: one tenant failed:", e instanceof Error ? e.message : "unknown");
    }
  }
}
