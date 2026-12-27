// Kontrakan: rent periods longer than a month (migration 0071). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const owner = (name, fn) => test(name, () => as(db, OWNER, fn));

async function stay(t, start, months, { existing = false, room = "1-1" } = {}) {
  await t.q("update document_requirements set level = 'off'");
  const id = await t.one("insert into tenants (full_name, whatsapp) values ('Keluarga Uji', '6281200000001') returning id");
  return t.one(`select start_tenancy($1, (select id from rooms where code = $2), 'single', null, ${start}, 60000000, null, 0::smallint, 0, $3, null, $4::smallint, 4::smallint)`, [id, room, existing, months]);
}
const rent = (t, id) => t.q("select period_index n, period_start::text s, period_end::text e, amount::bigint::text a, status from invoices where tenancy_id = $1 and kind = 'rent' order by period_index", [id]);

owner("sewa tahunan: satu tagihan setahun, tahun berikutnya seminggu sebelum jatuh tempo", async (t) => {
  const id = await stay(t, `(${D} - interval '1 year')::date + 5`, 12, { existing: true });
  await t.q("select generate_due_invoices(7)");
  const rows = await rent(t, id);
  assert.equal(rows.length, 2);
  assert.equal(await t.one("select period_end - period_start > 360 from invoices where tenancy_id = $1 and period_index = 1", [id]), true);
  assert.equal(await t.one(`select due_date = ${D} + 5 from invoices where tenancy_id = $1 and period_index = 2`, [id]), true);
  assert.equal(await t.one("select household::int from tenancies where id = $1", [id]), 4);
});

owner("biaya bulanan dihitung untuk semua bulan di masa sewanya", async (t) => {
  await t.q(`insert into monthly_fees (name, amount, all_rooms, starts_on) values ('Sampah', 20000, true, ${D} - 400)`);
  const id = await stay(t, D, 6);
  assert.deepEqual((await t.q("select amount::int a, fees_label l from invoices where tenancy_id = $1 and kind = 'rent'", [id]))[0], { a: 60120000, l: "Sampah Rp120.000" });
});

owner("jatuh tempo digeser dan pindah rumah tetap memakai lama sewa yang sama", async (t) => {
  const id = await stay(t, `${D} - 20`, 6, { existing: true });
  await t.q(`select set_due_date($1, ${D} + 60)`, [id]);
  await t.be("admin");
  assert.equal(await t.one(`select period_start(t, 2) = ${D} + 60 from tenancies t where id = $1`, [id]), true);
  await t.be(OWNER);
  const moved = await t.one(`select move_room($1, (select id from rooms where code = '1-2'), ${D}, null)`, [id]);
  assert.deepEqual((await t.q("select rent_months m, household h from tenancies where id = $1", [moved]))[0], { m: 6, h: 4 });
});

owner("kos bulanan tidak berubah", async (t) => {
  await t.q("update document_requirements set level = 'off'");
  const id = await t.one("insert into tenants (full_name, whatsapp) values ('Rina', '6281200000001') returning id");
  const s = await t.one(`select start_tenancy($1, (select id from rooms where code = '1-1'), 'single', null, '2026-01-31', 1000000, null, 0::smallint, 0, true)`, [id]);
  const rows = await rent(t, s);
  assert.deepEqual(rows.slice(0, 3).map((r) => r.s), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.equal((await t.one("select my_plan()")).category, "kos");
});

owner("lama sewa bebas 1–36 bulan, dan serah terima sekali untuk masuk dan sekali untuk keluar", async (t) => {
  const id = await stay(t, D, 18);
  assert.equal(await t.one("select period_end from invoices where tenancy_id = $1 and kind = 'rent'", [id]).then((d) => new Date(d) > new Date(Date.now() + 500 * 864e5)), true);
  await t.refused("update property_settings set rent_months = 37", [], /check constraint/);
  const ADD = "insert into handovers (tenancy_id, moment, items, power_meter, keys) values ($1, $2, $3, '1250', 3)";
  await t.be(STAFF);
  await t.q(ADD, [id, "in", JSON.stringify([{ name: "Atap", ok: true, note: "" }])]);
  await t.refused(ADD, [id, "in", JSON.stringify([{ name: "Atap", ok: true, note: "" }])], /duplicate key/);
  await t.refused(ADD, [id, "out", "[]"], /check constraint/);
  await t.q("delete from handovers");
  assert.equal(await t.one("select count(*)::int from handovers"), 1);
  await t.be(STRANGER);
  assert.equal(await t.one("select count(*)::int from handovers"), 0);
});

owner("kontrakan tahunan: bayar 2 tahun di muka, potongan dan tulisannya per tahun", async (t) => {
  await t.q("insert into prepay_rules (months, kind, value) values (2, 'percent', 50), (24, 'percent', 5), (36, 'amount', 100000)");
  const id = await stay(t, D, 12);
  assert.deepEqual((await t.q("select total::bigint::text t, discount::int d, last_due = first_due + interval '1 year' y from prepay_quote($1, 2)", [id]))[0], { t: "114000000", d: 6000000, y: true });
  assert.equal(await t.one("select discount::int from prepay_quote($1, 3)", [id]), 3600000); // Rp100.000 a month, 36 months
  await t.refused("select * from prepay_quote($1, 6)", [id], /5 tahun/);
  await t.q(`select record_prepayment($1, 2, ${D})`, [id]);
  assert.deepEqual(await t.q("select discount_label l, status s from invoices where tenancy_id = $1 and kind = 'rent' order by period_index", [id]), [{ l: "Bayar 2 tahun di muka", s: "paid" }, { l: "Bayar 2 tahun di muka", s: "paid" }]);
  assert.equal(await t.one("select count(*)::int from payments where reference = 'Bayar 2 tahun di muka'"), 2);
});

owner("kontrakan bulanan dan potongan sewa per tagihan", async (t) => {
  const monthly = await stay(t, D, 1);
  await t.q("insert into prepay_rules (months, kind, value) values (12, 'percent', 10)");
  await t.q(`select record_prepayment($1, 12, ${D})`, [monthly]);
  assert.equal(await t.one("select distinct discount_label from invoices where tenancy_id = $1 and kind = 'rent'", [monthly]), "Bayar 12 bulan di muka");
  const yearly = await stay(t, D, 12, { room: "1-2" });
  await t.q("select add_rent_discount($1, 'Penyewa setia', 'amount', 2000000, 1, 1)", [yearly]);
  assert.equal(await t.one("select amount::int from invoices where tenancy_id = $1 and kind = 'rent'", [yearly]), 58000000);
});
