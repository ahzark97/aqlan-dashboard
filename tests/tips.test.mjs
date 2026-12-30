// Which feature introduces itself, and when (docs/TIPS-SPEC.md).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const jiti = createRequire(import.meta.url)("jiti").createJiti(import.meta.url);
const { TIPS, nextTip } = await jiti.import("../src/lib/tips.ts");
const f = (o = {}) => ({ seen: [], rested: true, units: 10, living: 0, staff: 0, imported: [], costs: false, items: false, no_id: 0, no_id_room: null, paid: false, late: 0, wording: false, signature: false, second_step: false, tasks: false, late_fee: false, late_tenants: 0, contracts: false, new_room: null, given: false, day_rent: true, jobs: true, ...o });
const key = (o, pro = true, now = false) => nextTip(f(o), pro, now)?.key ?? null;

test("habis undang staf: impor data, juga kalau tips hari ini sudah lewat", () => {
  assert.equal(key({ rested: false }), null);
  assert.equal(key({ rested: false, staff: 1 }, true, true), "import");
  assert.equal(key({ rested: false, seen: ["import"] }, true, true), null);
  assert.equal(nextTip(null, true, true), null);
});
test("tiap tips muncul karena ada pemicunya, dan tidak lagi setelah fiturnya dipakai", () => {
  const busy = { living: 8, imported: ["tenants", "past"], costs: true, items: true, paid: true, signature: true, second_step: true, seen: ["poster", "backup"] };
  assert.equal(key(busy), null);
  assert.equal(key({ ...busy, no_id: 2, no_id_room: "1-1" }), "id-photos");
  assert.equal(nextTip(f({ ...busy, no_id: 2, no_id_room: "1-1" }), true).href, "/kamar/1-1");
  assert.equal(key({ ...busy, late: 1 }), "wording"); assert.equal(key({ ...busy, late: 1, wording: true }), null);
  assert.equal(key({ ...busy, costs: false }), "costs"); assert.equal(key({ ...busy, costs: false }, false), null, "Pro saja");
  assert.equal(key({ ...busy, signature: false }), "signature"); assert.equal(key({ ...busy, second_step: false }), "second-step");
  assert.equal(key({ ...busy, staff: 1 }), "tasks"); assert.equal(key({ ...busy, staff: 1, tasks: true }), null); assert.equal(key({ ...busy, staff: 1 }, false), null, "Pro saja");
  assert.equal(key({ ...busy, staff: 2, tasks: true }), "one-person"); assert.equal(key({ ...busy, staff: 2, tasks: true, given: true }), null);
  assert.equal(key({ ...busy, new_room: "2-1" }), "contract"); assert.equal(key({ ...busy, new_room: "2-1", contracts: true }), null);
  assert.equal(key({ ...busy, wording: true, late_tenants: 2 }), "late-fee"); assert.equal(key({ ...busy, late_tenants: 1 }), null); assert.equal(key({ ...busy, late_tenants: 3, late_fee: true }), null);
  assert.equal(nextTip(f({ ...busy, staff: 2, tasks: undefined, given: undefined, contracts: undefined, new_room: undefined, late_fee: undefined, late_tenants: undefined }), true), null, "sebelum 0093: tips baru diam");
  assert.equal(key({ ...busy, staff: 1, tasks: true, jobs: false }), "who-does-what"); assert.equal(key({ ...busy, staff: 0, tasks: true, jobs: false }), null);
  assert.equal(nextTip(f(busy), true, false, true)?.key, "install", "di browser HP"); assert.equal(key({ ...busy }), null, "di komputer atau sudah dipasang");
  assert.equal(key({ ...busy, living: 6, day_rent: false }), "day-rent"); assert.equal(key({ ...busy, day_rent: false }), null, "hampir penuh"); assert.equal(key({ ...busy, living: 6, day_rent: undefined }), null);
  assert.equal(key({ ...busy, imported: [] }), null, "sudah hampir penuh: tidak ditawari impor");
});
test("semua tips menuju halaman yang ada dan menu yang ada", () => {
  const nav = fs.readFileSync("src/app/(app)/nav.tsx", "utf8");
  for (const t of TIPS) {
    const page = (typeof t.href === "string" ? t.href : t.href(f({ no_id_room: "x", new_room: "x" }))).split(/[?#]/)[0].replace("/kamar/x", "/kamar/[code]");
    assert.ok(fs.existsSync(`src/app/(app)${page}/page.tsx`), page);
    assert.ok(t.menu === "/akun" || nav.includes(`href: "${t.menu}"`), t.menu);
    assert.match(t.key, /^[a-z-]{2,30}$/);
  }
  assert.equal(new Set(TIPS.map((t) => t.key)).size, TIPS.length);
});
