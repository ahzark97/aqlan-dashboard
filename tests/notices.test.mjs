// Emails about plans and staff, the daily email's contents, and switching
// them off (migration 0063). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF } from "./db.mjs";

const TODAY = "(now() at time zone 'Asia/Jakarta')::date";
let db, daytime;
before(async () => {
  db = await openDb();
  await db.query("insert into private.app_secrets values ('alert', encode(sha256(convert_to('uji', 'UTF8')), 'hex')), ('gateway', encode(sha256(convert_to('uji', 'UTF8')), 'hex'))");
  await db.query("delete from private.notices"); // the test staff account "joined" just now
  daytime = (await db.query("select extract(hour from now() at time zone 'Asia/Jakarta') between 8 and 20 as d")).rows[0].d;
});
after(() => db.close());

const setSub = async (t, set, comped = false) => { await t.be("admin"); await t.q(`update subscriptions set comped = ${comped}, plan = 'pro', ${set}`); await t.be(null); };
const claim = (t) => t.one("select notice_claim('uji')");
const done = (t, n) => t.q("select notice_done('uji', $1)", [n.id]);
const off = async (t, keys) => { await t.be("admin"); await t.q("update property_settings set email_off = $1", [keys]); await t.be(null); };

test("hanya server dengan kata sandinya yang bisa mengambil email", () => as(db, null, async (t) => {
  await t.refused("select notice_claim('salah')", [], /Not allowed/);
  await t.refused("select notice_done('salah', gen_random_uuid())", [], /Not allowed/);
  await t.be(OWNER);
  await t.refused("select * from private.notices", [], /permission denied/);
}));

test("paket hampir habis: 7 hari dan 1 hari sebelumnya, masing-masing sekali", async (c) => {
  if (!daytime) return c.skip("pengingat hanya dibuat jam 8–20 WIB");
  await as(db, null, async (t) => {
    await setSub(t, `paid_until = ${TODAY} + 8`);
    assert.equal(await claim(t), null);
    await setSub(t, `paid_until = ${TODAY} + 7`);
    const a = await claim(t);
    assert.deepEqual([a.kind, a.days, a.trial, a.emails], ["ending7", 7, false, ["owner@example.test"]]);
    assert.equal(await claim(t), null); // on its way
    await done(t, a);
    await setSub(t, `paid_until = ${TODAY} + 1`); // another end date, last day
    const b = await claim(t);
    assert.deepEqual([b.kind, b.days], ["ending1", 1]);
    await done(t, b);
    assert.equal(await claim(t), null);
    await setSub(t, `paid_until = null, trial_until = ${TODAY} + 5`);
    assert.deepEqual([(await claim(t)).trial], [true]);
  });
  await as(db, null, async (t) => {
    await setSub(t, `paid_until = ${TODAY} - 1`);
    assert.equal(await claim(t), null); // already over
    await setSub(t, `paid_until = ${TODAY} + 3`, true);
    assert.equal(await claim(t), null); // Kozin's own kos
    await setSub(t, `paid_until = ${TODAY} + 3`);
    await off(t, ["ending"]);
    assert.equal(await claim(t), null);
    await off(t, []);
    const n = await claim(t);
    // Sending failed, then the owner renewed: no reminder any more.
    await t.be("admin");
    await t.q("update private.notices set claimed_at = now() - interval '31 minutes'");
    await t.be(null);
    assert.equal((await claim(t)).id, n.id); // tried again
    await t.be("admin");
    await t.q("update private.notices set claimed_at = now() - interval '31 minutes'");
    await setSub(t, `paid_until = ${TODAY} + 33`);
    assert.equal(await claim(t), null);
  });
});

test("pembayaran asli diterima: satu email; uji coba tidak", () => as(db, null, async (t) => {
  await setSub(t, "paid_until = null");
  for (const sandbox of [true, false]) {
    await t.be(OWNER);
    const { order_id: id } = await t.one("select subscription_start('uji', 'pro', 1, 79000, $1)", [sandbox]);
    await t.be(null);
    await t.q("select subscription_settle('uji', $1, 'settlement', $1, 79000, 'QRIS', now(), $2)", [id, sandbox]);
    const n = await claim(t);
    if (sandbox) { assert.equal(n, null); continue; }
    assert.deepEqual([n.kind, n.order.id, n.order.amount, n.order.months, n.order.method], ["paid", id, 79000, 1, "QRIS"]);
    await off(t, ["daily", "repairs", "tomorrow", "staff", "ending"]); // receipts always go out
    await done(t, n);
    assert.equal(await claim(t), null);
  }
}));

test("staf bergabung: pemilik dikabari sekali, juga saat kembali", () => as(db, "admin", async (t) => {
  await t.q("update profiles set active = false where id = $1", [STAFF]);
  assert.equal(await claim(t), null);
  await t.q("update profiles set active = true, sees_finance = true where id = $1", [STAFF]);
  await off(t, ["staff"]);
  assert.equal(await claim(t), null);
  await off(t, []);
  const n = await claim(t);
  assert.deepEqual([n.kind, n.staff, n.emails], ["staff", { name: "Staf Uji", finance: true }, ["owner@example.test"]]);
  await done(t, n);
  await t.be("admin");
  await t.q("update profiles set full_name = 'Lain', sees_finance = false where id = $1", [STAFF]);
  assert.equal(await claim(t), null);
}));

test("email harian: barang rusak dan biaya besok, dan bisa dimatikan", () => as(db, OWNER, async (t) => {
  const item = await t.one("select id from facility_items limit 1");
  const digest = () => t.one("select alert_digest()");
  assert.deepEqual([(await digest()).repairs, (await digest()).tomorrow], [[], []]);
  await t.q("insert into facility_events (item_id, event_type, condition_after, notes) values ($1, 'pemeriksaan', 'perlu_perbaikan', 'Bocor')", [item]);
  await t.q(`insert into expenses (category, description, period_month, amount, due_date) values ('lainnya', 'Besok', date_trunc('month', ${TODAY})::date, 5000, ${TODAY} + 1), ('lainnya', 'Lusa', date_trunc('month', ${TODAY})::date, 5000, ${TODAY} + 2)`);
  let d = await digest();
  assert.deepEqual([d.repairs.length, d.repairs[0].new, d.repairs[0].note, d.tomorrow.map((b) => b.description), d.bills], [1, true, "Bocor", ["Besok"], []]);
  // Broken before the last email: listed, but no longer news. A second look
  // at the same broken item doesn't make it news again.
  await t.be("admin");
  await t.q(`update facility_events set created_at = now() - interval '3 days' where item_id = $1`, [item]);
  await t.q(`insert into alert_log (property_id, day, claimed_at) select id, ${TODAY} - 1, now() - interval '1 day' from properties`);
  await t.be(OWNER);
  await t.q("insert into facility_events (item_id, event_type, condition_after) values ($1, 'pemeriksaan', 'perlu_perbaikan')", [item]);
  assert.equal((await digest()).repairs[0].new, false);
  await off(t, ["repairs", "tomorrow"]);
  await t.be(OWNER);
  d = await digest();
  assert.deepEqual([d.repairs, d.tomorrow], [[], []]);
  // The whole daily email off: this kos is never picked.
  await t.be("admin");
  await t.q("update property_settings set alert_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int, email_off = '{daily}'");
  await t.be(null);
  assert.equal((await t.one("select daily_alert_claim('uji')")).claimed, false);
  await off(t, []);
  assert.equal((await t.one("select daily_alert_claim('uji')")).claimed, true);
  await t.be(OWNER);
  await t.refused("update property_settings set email_off = '{password}'", [], /email_off/);
}));

test("rencana keluar: tidak ada tagihan sewa sesudahnya", () => as(db, OWNER, async (t) => {
  const room = await t.one("insert into rooms (code, floor) values ('9-1', 9) returning id");
  const who = await t.one("insert into tenants (full_name, whatsapp) values ('Uji', '6281200000000') returning id");
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', 'x', $2, now())", [who, OWNER]);
  await t.q(`select start_tenancy($1, $2, 'single', null, ${TODAY}, 1000000, null, 0::smallint, 0, false)`, [who, room]);
  const n = () => t.one("select count(*)::int from invoices i join tenancies x on x.id = i.tenancy_id where x.tenant_id = $1 and i.kind = 'rent'", [who]);
  await t.q(`update tenancies set end_date = ${TODAY} + 10 where tenant_id = $1`, [who]);
  await t.q("select generate_due_invoices(40)");
  assert.equal(await n(), 1);
  await t.q("update tenancies set end_date = null where tenant_id = $1", [who]);
  await t.q("select generate_due_invoices(40)");
  assert.equal(await n(), 2);
}));

const recap = (t) => t.one("select recap_claim('uji')");
const again = async (t) => { await t.be("admin"); await t.q("delete from private.recap_log"); await t.be(null); };

test("rekap malam: pembayaran, kerusakan, masuk dan keluar besok, sekali sehari", () => as(db, OWNER, async (t) => {
  const D = TODAY;
  const doc = (who) => t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $3, $2, now())", [who, OWNER, `uji/${who}.jpg`]);
  const person = async (name) => { const id = await t.one("insert into tenants (full_name, whatsapp) values ($1, '6281200000000') returning id", [name]); await doc(id); return id; };
  const room = (code) => t.one("insert into rooms (code, floor) values ($1, 9) returning id", [code]);
  const r1 = await room("9-1");
  const stay = await t.one(`select start_tenancy($1, $2, 'single', null, ${D} - 40, 1000000, null, 0::smallint, 500000, false)`, [await person("Rina Uji"), r1]);
  await t.q(`select start_tenancy($1, $2, 'single', null, ${D} + 1, 1000000, null, 0::smallint, 0, false)`, [await person("Baru Uji"), await room("9-2")]);
  await t.q(`select start_tenancy($1, $2, 'single', null, ${D} + 2, 1000000, null, 0::smallint, 0, false)`, [await person("Lusa Uji"), await room("9-3")]);
  await t.be("admin");
  await t.q("update tenancies set created_at = now() - interval '1 day'"); // one test is one moment
  await t.q(`update tenancies set end_date = ${D} + 1 where id = $1`, [stay]);
  await t.q("update property_settings set alert_emails = array['ayah@example.test'], recap_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int");
  await t.q("update subscriptions set comped = true, plan = 'pro'");
  await t.be(OWNER);
  const bill = await t.one("select id from invoices where tenancy_id = $1 and kind = 'rent' order by due_date limit 1", [stay]);
  await t.q(`select record_payment($1, 100000, ${D} - 30)`, [bill]); // typed in late
  await t.q(`select record_payment($1, 200000, ${D})`, [bill]);
  await t.q("select void_payment($1, 'salah catat')", [await t.one(`select record_payment($1, 300000, ${D})`, [bill])]);
  await t.q("insert into facility_events (item_id, event_type, condition_after, notes) select id, 'pemeriksaan', 'perlu_perbaikan', 'Bocor' from facility_items limit 1");
  await t.refused("select private.recap_digest(null, now())", [], /permission denied/);
  await t.refused("select recap_claim('salah')", [], /Not allowed/);
  await t.be("admin");
  await t.q("insert into tasks (property_id, room_id, source, kind, title) select property_id, id, 'report', 'air', 'Keran bocor' from rooms where id = $1", [r1]);
  await t.be(null);
  const d = await recap(t);
  assert.deepEqual([d.emails, d.payments.map((p) => [p.tenant, p.room, p.amount, p.left]), d.reports.map((r) => [r.room, r.title]), d.broken.map((b) => b.note), d.arrivals, d.leaving.map((l) => [l.tenant, l.deposit])],
    [["ayah@example.test"], [["Rina Uji", "9-1", 200000, 700000]], [["9-1", "Keran bocor"]], ["Bocor"], [{ room: "9-2", tenant: "Baru Uji" }], [["Rina Uji", 500000]]]);
  assert.equal(await recap(t), null); // once a day
  await t.q("select recap_failed('uji', $1)", [d.property]);
  assert.equal((await recap(t)).property, d.property); // sending failed: offered again
  await again(t);
  await off(t, ["recap"]);
  assert.equal(await recap(t), null);
  await off(t, []);
  await setSub(t, `trial_until = null, paid_until = ${D} - 1`);
  assert.equal(await recap(t), null); // the plan ended
}));

test("rekap malam: sewa harian ikut, kecuali yang uangnya dikembalikan", () => as(db, OWNER, async (t) => {
  await t.q("insert into rooms (code, floor) values ('9-5', 9), ('9-6', 9), ('9-7', 9)");
  await t.be("admin");
  await t.q("update subscriptions set comped = true, plan = 'pro'");
  await t.q("update property_settings set alert_emails = array['ayah@example.test'], recap_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int");
  await t.be(OWNER);
  await t.q("select set_day_rent(true, 150000, null)");
  const book = (room, name) => t.one(`select book_day_rent($1, $2, '6281200000009', 1, ${TODAY}, 2, 'cash')`, [room, name]);
  await book("9-5", "Tamu Uji");
  await t.q("select cancel_day_rent($1, false)", [await book("9-6", "Batal Uji")]);
  await t.q("select cancel_day_rent($1, true)", [await book("9-7", "Hangus Uji")]);
  await t.be("admin");
  await t.q("update day_rents set created_at = now() + interval '1 second'"); // one test is one moment
  await t.be(null);
  const d = await recap(t);
  assert.deepEqual(d.day_rents.map((x) => [x.room, x.tenant, x.days, x.amount, x.method]), [["9-5", "Tamu Uji", 2, 300000, "cash"], ["9-7", "Hangus Uji", 2, 300000, "cash"]]);
}));

test("email pagi dan rekap: sewa yang telat 1 hari sudah tertulis, juga di masa tenggang denda", () => as(db, OWNER, async (t) => {
  const D = "(now() at time zone 'Asia/Jakarta')::date";
  const who = await t.one("insert into tenants (full_name, whatsapp) values ('Telat Uji', '6281200000001') returning id");
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $3, $2, now())", [who, OWNER, `uji/${who}.jpg`]);
  const room = await t.one("insert into rooms (code, floor) values ('9-8', 9) returning id");
  await t.q(`select start_tenancy($1, $2, 'single', null, ${D} - 1, 1000000, null, 0::smallint, 0, false)`, [who, room]);
  const mine = (list) => list.filter((x) => x.tenant === "Telat Uji");
  assert.equal(await t.one("select overdue_grace_days from property_settings"), 3);
  assert.deepEqual(mine((await t.one("select alert_digest()")).rent).map((r) => [r.room, r.days_late, r.remaining]), [["9-8", 1, 1000000]]);
  await t.be("admin");
  await t.q("update property_settings set alert_emails = array['ayah@example.test'], recap_hour = extract(hour from now() at time zone 'Asia/Jakarta')::int");
  await t.q("update subscriptions set comped = true, plan = 'pro'");
  await t.be(null);
  assert.deepEqual(mine((await recap(t)).late).map((r) => [r.room, r.days, r.left]), [["9-8", 1, 1000000]]);
}));

test("laporan lewat QR: langsung satu email, bisa dimatikan", () => as(db, null, async (t) => {
  await t.be("admin");
  await t.q("update property_settings set alert_emails = array['ayah@example.test']");
  await t.q("update subscriptions set comped = true, plan = 'pro'");
  await t.q("insert into tasks (property_id, title) select id, 'Tugas sendiri' from properties where founding");
  await t.be(null);
  assert.equal(await claim(t), null);
  const report = async (title) => { await t.be("admin"); await t.q("insert into tasks (property_id, room_id, source, kind, title) select property_id, id, 'report', 'air', $1 from rooms order by code limit 1", [title]); await t.be(null); };
  await report("Keran bocor");
  const n = await claim(t);
  assert.deepEqual([n.kind, n.emails, n.report.title, n.report.kind, n.report.photo], ["report", ["ayah@example.test"], "Keran bocor", "air", false]);
  await done(t, n);
  await off(t, ["reports"]);
  await report("Lampu mati");
  assert.equal(await claim(t), null);
}));
