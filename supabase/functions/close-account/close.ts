// Closing accounts whose 14 days are over, apart from index.ts so
// tests/import-close.test.mjs can run it against made-up data.

type Failure = { message: string } | null;
export type CloseIo = {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: Failure }>;
  remove(bucket: string, names: string[]): PromiseLike<{ error: Failure }>;
};
export type CloseResult = { live: boolean; due: number; closed: number; failed: number };

export async function runClose(
  io: CloseIo,
  secret: string,
  { dry = false, budgetMs = 20_000, now = Date.now }: { dry?: boolean; budgetMs?: number; now?: () => number } = {},
): Promise<CloseResult> {
  const start = now();
  const ask = async <T>(fn: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await io.rpc(fn, { p_secret: secret, ...args });
    if (error) throw new Error(error.message);
    return data as T;
  };
  const { live, due } = await ask<{ live: boolean; due: number }>("close_count");
  const result: CloseResult = { live: live && !dry, due, closed: 0, failed: 0 };
  if (!result.live) return result;

  const seen: string[] = [];
  const rounds = new Map<string, number>();
  // What doesn't fit in the time is still due, so the next night goes on with it.
  while (now() - start < budgetMs) {
    const next = await ask<{ kos: string; files: { bucket: string; name: string }[] } | null>("close_next", { p_skip: seen });
    if (!next) break;
    try {
      // Files first, 500 at a time; the database refuses while one is left.
      if (next.files.length) {
        const round = (rounds.get(next.kos) ?? 0) + 1;
        rounds.set(next.kos, round);
        for (const bucket of new Set(next.files.map((f) => f.bucket))) {
          const { error } = await io.remove(bucket, next.files.filter((f) => f.bucket === bucket).map((f) => f.name));
          if (error) throw new Error(error.message);
        }
        if (next.files.length === 500 && round < 40) continue;
      }
      if (!(await ask<boolean>("close_finish", { p_kos: next.kos }))) throw new Error("not finished");
      result.closed++;
    } catch (e) {
      result.failed++;
      console.error("close-account: one account failed:", e instanceof Error ? e.message : "unknown"); // no names
    }
    seen.push(next.kos);
  }
  return result;
}
