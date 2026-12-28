// The free profit calculator. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { createJiti } = createRequire(import.meta.url)("jiti");
const { kosProfit } = await createJiti(import.meta.url).import("../src/lib/kos-profit.ts");

test("kalkulator kos: untung, balik biaya, kamar kosong, balik modal", () => {
  const r = kosProfit({ rooms: 10, rent: 1_500_000, full: 90, costs: 3_900_000, capital: 1_152_000_000 });
  assert.deepEqual([r.income, r.profit, r.breakEven, r.emptyDay, r.payback], [13_500_000, 9_600_000, 3, 50_000, 10]);
  assert.equal(kosProfit({ rooms: 2, rent: 1_000_000, full: 50, costs: 3_000_000, capital: 1 }).payback, null); // a loss never pays back
  assert.equal(kosProfit({ rooms: 2, rent: 0, full: 50, costs: 1, capital: 0 }).breakEven, null);
});
