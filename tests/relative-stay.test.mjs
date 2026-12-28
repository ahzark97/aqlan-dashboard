// A tenant's relative rents another room by the day (0077). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());

const D = "(now() at time zone 'Asia/Jakarta')::date";
const START = `select start_tenancy($1, $2, 'single', null, ${D} + $3::int, 1000000, null, 0::smallint, 500000, false)`;
const REC = `select record_relative_stay($1, $2, ${D} + $3::int, $4, $5)`;
const room = (t, code) => t.one("insert into rooms (code, floor) values ($1, 9) returning id", [code]);
const tenant = async (t, name) => {
  const id = await t.one("insert into tenants (full_name, whatsapp) values ($1, '6281200000000') returning id", [name]);
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $2, $3, now())", [id, `uji/${id}.jpg`, OWNER]);
  return id;
};
// Rina lives in 9-1; 9-2 is empty; one person 150.000 a day, two 200.000.
async function setup(t) {
  const home = await room(t, "9-1"), other = await room(t, "9-2");
  const stay = await t.one(START, [await tenant(t, "Rina"), home, -40]);
  await t.q("update property_settings set relative_day_rate_one = 150000, relative_day_rate_two = 200000");
  return { home, other, stay };
}

test("harga: 1 orang 150 ribu, 2 orang 200 ribu per hari, ditagih ke penghuni", () =>
  as(db, OWNER, async (t) => {
    const { stay } = await setup(t);
    const one = await t.one(REC, [stay, "9-2", 0, 3, 1]);
    const two = await t.one(REC, [stay, "9-2", 3, 2, 2]);
    const bills = await t.q("select amount::int, kind::text, status::text, tenancy_id, description from invoices where id = any($1) order by due_date", [[one, two]]);
    assert.deepEqual(bills.map((b) => [b.amount, b.kind, b.status, b.tenancy_id]), [[450000, "guest_fee", "unpaid", stay], [400000, "guest_fee", "unpaid", stay]]);
    assert.match(bills[0].description, /Kerabat sewa kamar 9-2, 1 orang, 3 hari/);
  }));

test("tanpa harga, orang ketiga, kamar sendiri: ditolak", () =>
  as(db, OWNER, async (t) => {
    const { stay } = await setup(t);
    await t.refused(REC, [stay, "9-1", 0, 1, 1], /kamar lain/);
    await t.refused(REC, [stay, "tidak-ada", 0, 1, 1], /kamar lain/);
    await t.refused(REC, [stay, "9-2", 0, 1, 3], /1 atau 2 orang/);
    await t.refused(REC, [stay, "9-2", 0, 0, 1], /1 sampai 31/);
    await t.q("update property_settings set relative_day_rate_two = null");
    await t.refused(REC, [stay, "9-2", 0, 1, 2], /belum diisi/);
  }));

test("satu kamar tidak dipakai dua kali", () =>
  as(db, OWNER, async (t) => {
    const { other, stay } = await setup(t);
    await t.one(REC, [stay, "9-2", 2, 3, 1]); // days 2, 3, 4
    await t.refused(REC, [stay, "9-2", 4, 1, 1], /kerabat lain/);
    await t.one(REC, [stay, "9-2", 5, 1, 1]); // from the day the first one leaves
    await t.refused(START, [await tenant(t, "Sari"), other, 0], /dipakai kerabat/);
    await t.refused(START, [await tenant(t, "Sari"), other, 5], /dipakai kerabat/);
    await t.one(START, [await tenant(t, "Sari"), other, 6]);
    await t.refused(REC, [stay, "9-2", 6, 1, 1], /sudah dipesan/);
  }));

test("kamar yang ditempati atau ditutup: ditolak", () =>
  as(db, OWNER, async (t) => {
    const { other, stay } = await setup(t);
    await t.q("update rooms set blocked_reason = 'maintenance' where id = $1", [other]);
    await t.refused(REC, [stay, "9-2", 0, 1, 1], /tidak disewakan/);
    await t.q("update rooms set blocked_reason = null where id = $1", [other]);
    await t.one(START, [await tenant(t, "Sari"), other, 0]);
    await t.refused(REC, [stay, "9-2", 0, 1, 1], /masih ditempati/);
  }));

test("batal: tagihan batal dan kamar bebas; yang sudah dibayar tidak bisa", () =>
  as(db, OWNER, async (t) => {
    const { other, stay } = await setup(t);
    const bill = await t.one(REC, [stay, "9-2", 0, 3, 1]);
    await t.q("select cancel_guest_stay((select id from guest_stays where invoice_id = $1))", [bill]);
    assert.equal(await t.one("select status::text from invoices where id = $1", [bill]), "void");
    const paid = await t.one(REC, [stay, "9-2", 0, 3, 1]);
    await t.q(`select record_payment($1, 450000, ${D})`, [paid]);
    await t.refused("select cancel_guest_stay((select id from guest_stays where invoice_id = $1))", [paid], /sudah dibayar/);
    await t.refused(START, [await tenant(t, "Sari"), other, 0], /dipakai kerabat/);
  }));

test("staf boleh mencatat tapi tidak membatalkan; orang luar tidak boleh apa-apa", () =>
  as(db, OWNER, async (t) => {
    const { stay } = await setup(t);
    await t.be(STAFF);
    await t.one(REC, [stay, "9-2", 0, 1, 1]);
    await t.refused("select cancel_guest_stay((select id from guest_stays limit 1))", [], /Not allowed/);
    await t.be(STRANGER);
    await t.refused(REC, [stay, "9-2", 5, 1, 1], /Not allowed/);
  }));

test("tamu di kamar penghuni sendiri tetap seperti dulu", () =>
  as(db, OWNER, async (t) => {
    const { stay } = await setup(t);
    await t.q("update property_settings set guest_fee_per_night = 70000");
    const bill = await t.one(`select record_guest_stay($1, ${D}, 2)`, [stay]);
    assert.equal(Number(await t.one("select amount from invoices where id = $1", [bill])), 140000);
    // With the number of people (0078): on the bill, and the price is per person.
    const three = await t.one(`select record_guest_stay($1, ${D}, 2, null, 3)`, [stay]);
    const row = (await t.q("select amount::int, description from invoices where id = $1", [three]))[0];
    assert.equal(row.amount, 420000);
    assert.match(row.description, /^Tamu menginap 3 orang, 2 malam/);
    await t.q("select cancel_guest_stay((select id from guest_stays where invoice_id = $1))", [three]);
    assert.equal(await t.one("select status::text from invoices where id = $1", [three]), "void");
    assert.equal(await t.one("select cancelled_on is not null from guest_stays where invoice_id = $1", [three]), true);
    await t.refused(`select record_guest_stay($1, ${D}, 2, null, 11)`, [stay], /1 sampai 10/);
    await t.refused(`select record_guest_stay($1, ${D}, 2, null, 0)`, [stay], /1 sampai 10/);
  }));
