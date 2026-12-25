// The empty rooms report: which days count, and what they cost.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyRooms, roomPrice } from "../src/lib/empty-rooms.ts";

const room = (o) => ({ code: "1-1", added: "2026-01-01", offList: false, price: 1_500_000, stays: [], ...o });
const one = (o, from = "2026-01-01", to = "2026-03-31") => emptyRooms([room(o)], from, to)[0];

test("jeda antara dua penghuni dihitung, hari pindah tidak dobel", () => {
  const r = one({ stays: [{ from: "2026-01-01", to: "2026-02-01" }, { from: "2026-02-11", to: null }] });
  assert.deepEqual(r.gaps, [{ from: "2026-02-01", to: "2026-02-10" }]);
  assert.equal(r.days, 10);
  assert.equal(r.lost, 500_000);
  assert.equal(r.now, false);
});

test("keluar dan masuk di hari yang sama: tidak pernah kosong", () => {
  assert.equal(one({ stays: [{ from: "2025-11-01", to: "2026-02-01" }, { from: "2026-02-01", to: null }] }).days, 0);
});

test("hari sebelum kamar dicatat tidak dihitung", () => {
  const r = one({ added: "2026-03-22" });
  assert.equal(r.days, 10);
  assert.equal(r.since, "2026-03-22");
  assert.equal(r.now, true);
  // A first tenant from before the room was added moves that day back.
  assert.equal(one({ added: "2026-03-22", stays: [{ from: "2026-03-01", to: "2026-03-11" }] }).days, 21);
});

test("dipotong pada batas periode, termasuk hari terakhir", () => {
  const r = one({ added: "2025-01-01", stays: [{ from: "2026-01-06", to: "2026-03-31" }] });
  assert.deepEqual(r.gaps, [{ from: "2026-01-01", to: "2026-01-05" }, { from: "2026-03-31", to: "2026-03-31" }]);
});

test("kamar yang tidak disewakan atau belum ada dilewati; rugi terbesar di atas", () => {
  assert.deepEqual(emptyRooms([room({ offList: true }), room({ code: "2-1", added: "2026-04-05" })], "2026-01-01", "2026-03-31"), []);
  const list = emptyRooms([room({ price: 1_000_000 }), room({ code: "2-1", price: 2_000_000 })], "2026-01-01", "2026-03-31");
  assert.deepEqual(list.map((r) => r.code), ["2-1", "1-1"]);
});

test("harga sebulan: sewa penghuni sekarang, lalu harga kamar, lalu harga kos", () => {
  assert.equal(roomPrice(2_400_000, null, 2_100_000, 2_400_000), 2_400_000);
  assert.equal(roomPrice(null, 1_900_000, 2_100_000, 2_400_000), 1_900_000);
  assert.equal(roomPrice(undefined, null, 2_100_000, 2_400_000), 2_100_000);
  assert.equal(roomPrice(undefined, undefined, undefined, 1_500_000), 1_500_000);
  assert.equal(roomPrice(undefined, undefined, null, undefined), 0);
});
