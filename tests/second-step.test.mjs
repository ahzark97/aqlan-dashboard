// Signing in with a second step (migration 0075). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const factor = async (t, who, status) => { await t.be("admin"); await t.q("insert into auth.mfa_factors (user_id, status) values ($1, $2)", [who, status]); await t.be(who); };
const level = (t, aal) => t.q("select set_config('test.aal', $1, true)", [aal]);
const sees = async (t) => ({ rooms: (await t.one("select count(*)::int from rooms")) > 0, owner: await t.one("select is_owner()"), money: await t.one("select sees_finance()"), kos: (await t.one("select current_property_id()")) !== null, code: await t.one("select needs_code()") });
const ALL = { rooms: true, owner: true, money: true, kos: true, code: false }, NONE = { rooms: false, owner: false, money: false, kos: false, code: true };

test("tanpa dua langkah semuanya seperti biasa", () => as(db, OWNER, async (t) => assert.deepEqual(await sees(t), ALL)));

test("kata sandi saja tidak membuka apa pun setelah dua langkah menyala", () => as(db, OWNER, async (t) => {
  await factor(t, OWNER, "unverified"); // scanned, not confirmed yet: must not lock anyone out
  assert.deepEqual(await sees(t), ALL);
  await factor(t, OWNER, "verified");
  assert.deepEqual(await sees(t), NONE);
  for (const table of ["tenants", "tenant_documents", "invoices", "payments", "contracts", "tasks", "property_settings", "subscriptions"])
    assert.equal(await t.one(`select count(*)::int from ${table}`), 0, table);
  assert.equal(await t.one("select my_plan() is null"), true);
  await t.refused("insert into tenants (full_name, whatsapp) values ('X', '6281200000001')", [], /row-level security|null value|Hanya pemilik/);
  await t.refused("select create_staff_invite('Sari', false)", [], /./);
  await level(t, "aal2");
  assert.deepEqual(await sees(t), ALL);
}));

test("dua langkah milik satu orang tidak mengunci orang lain", () => as(db, STAFF, async (t) => {
  await factor(t, OWNER, "verified");
  await t.be(STAFF);
  assert.equal(await t.one("select is_staff()"), true);
  assert.equal(await t.one("select needs_code()"), false);
}));
