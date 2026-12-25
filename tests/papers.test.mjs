// The words and sums printed on receipts and bills. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { terbilang } from "../src/lib/terbilang.ts";
import { billLines } from "../src/lib/bill-lines.ts";

test("terbilang: nominal dalam kata", () => {
  for (const [n, words] of [
    [0, "nol rupiah"], [11, "sebelas rupiah"], [15, "lima belas rupiah"], [100, "seratus rupiah"], [1000, "seribu rupiah"],
    [1100, "seribu seratus rupiah"], [11000, "sebelas ribu rupiah"], [100000, "seratus ribu rupiah"], [1000000, "satu juta rupiah"],
    [1550000, "satu juta lima ratus lima puluh ribu rupiah"], [2001001, "dua juta seribu satu rupiah"],
    [12345678, "dua belas juta tiga ratus empat puluh lima ribu enam ratus tujuh puluh delapan rupiah"], [1000000000, "satu miliar rupiah"],
  ]) assert.equal(terbilang(n), words);
});

const bill = (o) => ({ amount: 1500000, base_amount: null, discount_amount: 0, discount_label: null, fees_amount: 0, fees_label: null, ...o });
const sum = (lines) => lines.reduce((s, l) => s + l.amount, 0);

test("rincian tagihan selalu sama dengan jumlahnya", () => {
  assert.deepEqual(billLines("Sewa", bill()), [{ label: "Sewa", amount: 1500000 }]);
  const fees = billLines("Sewa", bill({ amount: 1600000, fees_amount: 100000, fees_label: "Air Rp50.000, Parkir motor Rp50.000" }));
  assert.deepEqual(fees, [{ label: "Sewa", amount: 1500000 }, { label: "Air", amount: 50000 }, { label: "Parkir motor", amount: 50000 }]);
  const off = billLines("Sewa", bill({ amount: 1450000, base_amount: 1500000, discount_amount: 100000, discount_label: "Promo", fees_amount: 50000, fees_label: "Air Rp50.000" }));
  assert.deepEqual(off.map((l) => l.amount), [1500000, -100000, 50000]);
  // A label that can't be split, or parts that don't add up: still the right total.
  assert.deepEqual(billLines("Sewa", bill({ fees_amount: 70000, fees_label: "Air, dll" })).map((l) => l.amount), [1430000, 70000]);
  assert.deepEqual(billLines("Sewa", bill({ base_amount: 9, discount_amount: 5 })), [{ label: "Sewa", amount: 1500000 }]);
  for (const l of [fees, off]) assert.ok(sum(l) > 0);
});
