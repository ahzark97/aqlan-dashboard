// Bringing in an owner's own list (0090) and closing an account (0091).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER as OTHER } from "./db.mjs";
import { runClose } from "../supabase/functions/close-account/close.ts";

const SECRET = "rahasia-uji", D = "(now() at time zone 'Asia/Jakarta')::date";
let db;
before(async () => {
  db = await openDb();
  await db.query("update private.signup_hold set hold = false");
  await db.query("insert into private.app_secrets values ('alert', encode(sha256(convert_to($1, 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex", [SECRET]);
});
after(() => db.close());
const run = (name, who, fn) => test(name, () => as(db, who, fn));
const day = async (t, ago) => t.one(`select (${D} - ${ago})::text`);
const IMPORT = "select import_data($1, $2, $3)";
const MORE = "select import_more($1, $2, $3)";
const J = JSON.stringify;
const open = async (t, on = true) => { await t.be("admin"); await t.q("update private.close_switch set live = $1", [on]); };
async function newKos(t) {
  await t.be(OTHER);
  await t.q("select create_kos('Kos Baru', 'Bu Baru', false)");
}

run("impor: kamar baru, penghuni, tagihan lama lunas, tanpa KTP dan tanpa komisi agen", OTHER, async (t) => {
  await newKos(t);
  await t.q("update property_settings set agent_commission_amount = 300000");
  const rows = [
    { line: 2, name: "Rina Contoh", whatsapp: "6281200000001", room: "A1", start: await day(t, 100), rent: 1500000, deposit: 500000, gender: "female" },
    { line: 3, name: "Budi Contoh", whatsapp: "6281200000002", room: "a2", start: await day(t, 70), rent: 1400000, unpaid: true, end: await day(t, -30) },
  ];
  await t.q(IMPORT, ["daftar.xlsx", J([{ code: "A1", floor: 1 }, { code: "A2", floor: 1 }]), J(rows)]);
  assert.equal(await t.one("select count(*)::int from tenancies where status = 'active'"), 2);
  assert.equal(await t.one("select count(*)::int from expenses"), 0);
  const open = await t.q("select n.full_name, i.kind, i.due_date <= current_date + 1 as due from invoices i join tenancies t on t.id = i.tenancy_id join tenants n on n.id = t.tenant_id where i.status <> 'paid'");
  assert.deepEqual(open, [{ full_name: "Budi Contoh", kind: "rent", due: true }]);
  // outside an import the ID photo is still asked for
  await t.q("insert into rooms (code, floor) values ('A3', 1)");
  await t.q("insert into tenants (full_name, whatsapp) values ('Tanpa KTP', '6281200000009')");
  await t.refused(`select start_tenancy((select id from tenants where full_name = 'Tanpa KTP'), (select id from rooms where code = 'A3'), 'single', null, ${D}, 1000000, null, 0::smallint, 0, true)`, [], /KTP/);
});

run("impor: satu baris salah, tidak ada yang masuk", OTHER, async (t) => {
  await newKos(t);
  const ok = { line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 10), rent: 1500000 };
  const rooms = J([{ code: "A1", floor: 1 }]);
  await t.refused(IMPORT, ["x", rooms, J([ok, { ...ok, line: 7 }])], /Baris 7: Kamar ini sudah ada penghuninya/);
  await t.refused(IMPORT, ["x", rooms, J([{ ...ok, start: await day(t, -3) }])], /Baris 2: Tanggal masuk/);
  await t.refused(IMPORT, ["x", "[]", J([ok])], /Kamar tidak ditemukan/);
  await t.refused(IMPORT, ["x", rooms, "[]"], /300 baris/);
  await t.refused(IMPORT, ["x", J(Array.from({ length: 11 }, (_, i) => ({ code: `B${i}`, floor: 1 }))), J([ok])], /paling banyak 10 kamar/);
  assert.equal(await t.one("select count(*)::int from tenants"), 0);
  assert.equal(await t.one("select count(*)::int from imports"), 0);
});

run("impor hanya untuk pemilik yang sudah diberi akses", STAFF, async (t) => {
  await t.refused(IMPORT, ["x", "[]", J([{ line: 1 }])], /Tidak diizinkan/);
  await t.refused("select undo_import(gen_random_uuid())", [], /Tidak diizinkan/);
  await newKos(t);
  await t.be("admin");
  await t.q("update subscriptions set let_in_at = null where property_id = (select property_id from profiles where id = $1)", [OTHER]);
  await t.be(OTHER);
  await t.refused(IMPORT, ["x", "[]", J([{ line: 1 }])], /Akses belum dibuka/);
});

run("impor bisa dibatalkan, tapi tidak setelah ada pembayaran baru, dan tidak oleh kos lain", OTHER, async (t) => {
  await newKos(t);
  const row = { line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 40), rent: 1500000, deposit: 200000 };
  const add = async (r) => t.one(IMPORT, ["x", J([{ code: r.room, floor: 1 }]), J([r])]);
  const one = await add(row);
  await t.be(OWNER);
  await t.refused("select undo_import($1)", [one], /tidak bisa dibatalkan/);
  await t.be(OTHER);
  await t.q("select undo_import($1)", [one]);
  for (const x of ["tenants", "tenancies", "invoices", "payments", "rooms"]) assert.equal(await t.one(`select count(*)::int from ${x}`), 0, x);
  await t.refused("select undo_import($1)", [one], /tidak bisa dibatalkan/);
  const two = await add({ ...row, unpaid: true });
  await t.q("select record_payment((select id from invoices where status = 'unpaid' and kind = 'rent'), 1500000, $1, null, null, null, 'cash')", [await day(t, 0)]);
  await t.refused("select undo_import($1)", [two], /pembayaran, dokumen/);
});

run("impor penghuni lama: tanpa tagihan, tidak boleh bertabrakan, bisa dibatalkan", OTHER, async (t) => {
  await newKos(t);
  await t.q(IMPORT, ["x", J([{ code: "A1", floor: 1 }]), J([{ line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 40), rent: 1500000 }])]);
  const bills = await t.one("select count(*)::int from invoices");
  const old = { line: 2, name: "Lama", whatsapp: "6281200000005", room: "a1", start: await day(t, 300), end: await day(t, 100), rent: 1200000, husband: "Joko" };
  await t.q("update property_settings set kos_types = '{putri}'");
  const id = await t.one(MORE, ["past", "lama.csv", J([old])]);
  assert.deepEqual(await t.q("select status::text, occupant_type::text o from tenancies where end_date is not null"), [{ status: "ended", o: "married_couple" }]);
  assert.equal(await t.one("select count(*)::int from invoices"), bills);
  await t.refused(MORE, ["past", "x", J([{ ...old, line: 9, start: await day(t, 150), end: await day(t, 90) }])], /Baris 9: Kamar ini ditempati orang lain/);
  await t.refused(MORE, ["past", "x", J([{ ...old, start: await day(t, 60), end: await day(t, 30) }])], /ditempati orang lain/);
  await t.refused(MORE, ["past", "x", J([{ ...old, room: "Z9" }])], /Kamar tidak ditemukan/);
  await t.q("select undo_import($1)", [id]);
  assert.equal(await t.one("select count(*)::int from tenants"), 1);
  assert.equal(await t.one("select count(*)::int from rooms"), 1);
});

run("impor biaya dan barang: jenis baru dibuat, semua atau tidak sama sekali, bisa dibatalkan", OTHER, async (t) => {
  await newKos(t);
  await t.q("insert into rooms (code, floor) values ('A1', 1)");
  const d = await day(t, 35), cats = await t.one("select count(*)::int from expense_categories"), types = await t.one("select count(*)::int from facility_types");
  const cost = { line: 2, date: d, name: "PLN", amount: 750000, category: "listrik GEDUNG" };
  const costs = await t.one(MORE, ["costs", "biaya.xlsx", J([cost, { ...cost, line: 3, name: "Satpam", category: "Keamanan" }])]);
  assert.deepEqual(await t.q("select category::text, paid_on = due_date as ok, extract(day from period_month)::int as first from expenses order by description"), [{ category: "listrik_gedung", ok: true, first: 1 }, { category: "lainnya", ok: true, first: 1 }]);
  await t.refused(MORE, ["costs", "x", J([cost, { ...cost, line: 4, date: await day(t, -2) }])], /Baris 4: Tanggal bayar/);
  const items = await t.one(MORE, ["items", "barang.xlsx", J([{ line: 2, item: "kasur", room: "A1", bought: d, price: 900000 }, { line: 3, item: "Dispenser", item_en: "Water dispenser", place: "Dapur", quantity: 2, condition: "perlu_perbaikan" }])]);
  assert.deepEqual(await t.q("select f.name, i.quantity, i.condition::text, i.location_note from facility_items i join facility_types f on f.id = i.facility_type_id order by f.name"), [{ name: "Dispenser", quantity: 2, condition: "perlu_perbaikan", location_note: "Dapur" }, { name: "Kasur", quantity: 1, condition: "tersedia", location_note: null }]);
  await t.refused(MORE, ["lain", "x", J([cost])], /tidak dikenal/);
  await t.refused(MORE, ["items", "x", "[]"], /1\.000 baris/);
  await t.be(OWNER);
  await t.refused("select undo_import($1)", [costs], /tidak bisa dibatalkan/);
  await t.be(OTHER);
  await t.q("select undo_import($1)", [costs]);
  assert.equal(await t.one("select count(*)::int from expenses"), 0);
  assert.equal(await t.one("select count(*)::int from expense_categories"), cats);
  await t.q("insert into facility_events (item_id, event_type, condition_after) select id, 'pemeriksaan', 'tersedia' from facility_items limit 1");
  await t.refused("select undo_import($1)", [items], /catatan baru/);
  assert.equal(await t.one("select count(*)::int from facility_types"), types + 1);
  await t.be(STAFF);
  await t.refused(MORE, ["costs", "x", J([cost])], /Tidak diizinkan/);
});

run("tips: fakta dalam satu panggilan, tiap orang punya catatannya sendiri", OTHER, async (t) => {
  await newKos(t);
  let f = await t.one("select tip_facts()");
  assert.deepEqual([f.units, f.living, f.staff, f.costs, f.paid, f.second_step, f.rested, f.seen, f.imported], [0, 0, 0, false, false, false, true, [], []]);
  await t.q(IMPORT, ["x", J([{ code: "A1", floor: 1 }]), J([{ line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 40), rent: 1500000, unpaid: true }])]);
  await t.q("select tip_seen('import')"); await t.q("select tip_seen('import')"); await t.q("select tip_seen('Bukan Kunci!')");
  f = await t.one("select tip_facts()");
  assert.deepEqual([f.living, f.no_id, f.no_id_room, f.paid, f.late, f.rested, f.seen, f.imported], [1, 1, "A1", false, 1, false, ["import"], ["tenants"]]);
  assert.deepEqual([f.tasks, f.late_fee, f.late_tenants, f.contracts, f.new_room], [false, false, 1, false, null], "yang diimpor bukan penghuni baru");
  await t.q("insert into rooms (code, floor) values ('A2', 1)");
  await t.q("insert into tenants (full_name, whatsapp) values ('Baru', '6281200000002')");
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) select id, 'ktp_tenant', 'x', $1, now() from tenants where full_name = 'Baru'", [OTHER]);
  await t.q(`select start_tenancy((select id from tenants where full_name = 'Baru'), (select id from rooms where code = 'A2'), 'single', null, ${D}, 1000000, null, 0::smallint, 0, false)`);
  await t.q("insert into tasks (title) values ('Sapu')");
  await t.q(`update property_settings set late_fee_kind = 'once', late_fee_amount = 50000, late_fee_since = ${D}`);
  f = await t.one("select tip_facts()"); assert.deepEqual([f.tasks, f.late_fee, f.new_room], [true, true, "A2"]);
  await t.be(STAFF); assert.equal(await t.one("select tip_facts()"), null);
  await t.be(OWNER); assert.deepEqual((await t.one("select tip_facts()")).seen, []);
});

// ---- closing an account
const io = (t, files = true) => ({
  async rpc(fn, args) {
    await t.be("admin"); await t.exec("set local role service_role");
    const k = Object.keys(args);
    try { return { data: await t.one(`select public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(", ")})`, k.map((n) => args[n])), error: null }; }
    catch (e) { return { data: null, error: { message: e.message } }; }
  },
  async remove(bucket, names) {
    await t.be("admin");
    if (files) await t.q("delete from storage.objects where bucket_id = $1 and name = any ($2)", [bucket, names]);
    return { error: null };
  },
});

run("hapus akun: harus pemilik, nama harus sama, bisa dibatalkan, akun Kozin sendiri tidak bisa", STAFF, async (t) => {
  for (const q of ["select close_facts()", "select close_ask('Kos', 'coba')", "select close_cancel()"]) await t.refused(q, [], /Tidak diizinkan/);
  await t.be(OWNER);
  await t.refused("select close_ask((select property_name from property_settings), 'coba')", [], /sedang ditutup/);
  await open(t); await t.be(OWNER);
  await t.refused("select close_ask((select property_name from property_settings), 'coba')", [], /Akun utama Kozin/);
  await newKos(t);
  await t.refused("select close_ask('Kos Lain', 'coba')", [], /belum sama/);
  await t.refused("select close_ask('Kos Baru', 'iseng')", [], /alasannya/);
  assert.equal(await t.one("select close_ask(' kos baru ', 'coba')::text"), await day(t, -14));
  assert.equal(await t.one("select my_plan() ->> 'closing_on'"), await day(t, -14));
  const mail = async () => { await t.be(null); const n = await t.one("select notice_claim($1)", [SECRET]); return n; };
  let n; do n = await mail(); while (n && n.kind !== "closing");
  assert.equal(n.closing_on, await day(t, -14)); assert.deepEqual(n.emails, ["x@example.test"]);
  await t.be(OTHER);
  await t.q("select close_cancel()");
  assert.equal(await t.one("select my_plan() ->> 'closing_on'"), null);
});

run("sakelar hapus akun: hanya pemilik Kozin; dimatikan berarti tidak ada yang terhapus, dinyalakan lagi memberi 3 hari", OTHER, async (t) => {
  await newKos(t);
  await t.refused("select set_close_open(true)", [], /Tidak diizinkan/);
  assert.equal(await t.one("select close_state()"), null);
  assert.equal(await t.one("select my_plan() ->> 'close_open'"), "false");
  await t.be(STAFF); await t.refused("select set_close_open(true)", [], /Tidak diizinkan/);
  await t.be(OWNER); await t.q("select set_close_open(true)");
  await t.be(OTHER); await t.q("select close_ask('Kos Baru', 'coba')");
  await t.be(OWNER); assert.deepEqual(await t.one("select close_state()"), { on: true, asked: 1 });
  await t.q("select set_close_open(false)");
  await t.be("admin"); await t.q(`update private.closing set delete_on = ${D} - 5`);
  const kinds = async () => { await t.be(null); const got = []; for (let n; (n = await t.one("select notice_claim($1)", [SECRET])); ) got.push(n.kind); return got.filter((k) => k.startsWith("closing")); };
  assert.deepEqual(await kinds(), [], "tidak ada email selama mati");
  assert.equal((await runClose(io(t), SECRET)).closed, 0);
  await t.be(OTHER); assert.equal(await t.one("select my_plan() ->> 'close_open'"), "false");
  await t.be(OWNER); await t.q("select set_close_open(true)");
  await t.be(OTHER); assert.equal(await t.one("select my_plan() ->> 'closing_on'"), await day(t, -3));
  assert.deepEqual((await kinds()).sort(), ["closing", "closing3"]);
  assert.equal((await runClose(io(t), SECRET)).closed, 0);
});

run("hapus akun: menunggu tanggalnya dan sakelarnya, lalu semua data kos itu hilang dan kos lain utuh", OTHER, async (t) => {
  await newKos(t);
  await t.q(IMPORT, ["x", J([{ code: "A1", floor: 1 }]), J([{ line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 70), rent: 1500000, deposit: 500000 }])]);
  await t.q("insert into tasks (title, room_id) values ('Lampu', (select id from rooms))");
  await t.q(`insert into expenses (category, category_id, description, period_month, amount) select 'internet', id, 'WiFi', date_trunc('month', ${D})::date, 300000 from expense_categories where builtin = 'internet'`);
  await t.q("insert into facility_items (facility_type_id, room_id) select id, (select id from rooms) from facility_types limit 1");
  await t.q(MORE, ["costs", "x", J([{ line: 2, date: await day(t, 9), name: "Satpam", amount: 5000, category: "Keamanan" }])]);
  await t.q(MORE, ["items", "x", J([{ line: 2, item: "Dispenser", place: "Dapur" }])]);
  const kos = await t.one("select current_property_id()");
  await open(t); await t.be(OTHER);
  await t.q("select close_ask('Kos Baru', 'pindah')");
  await open(t, false);
  await t.be("admin");
  await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1), ('kos-logo', $2), ('tenant-docs', 'lain/ktp.jpg')", [`${kos}/a/ktp.jpg`, `${kos}/logo.png`]);
  await t.q("insert into subscription_orders (order_id, subscription_id, plan, months, amount, sandbox, status, paid_at) select 'KZN-0123456789abcdef0123', id, 'pro', 12, 590000, false, 'settlement', now() from subscriptions where property_id = $1", [kos]);
  const before = await t.one("select count(*)::int from rooms where property_id <> $1", [kos]);

  assert.deepEqual(await runClose(io(t), SECRET), { live: false, due: 0, closed: 0, failed: 0 });
  await t.be("admin"); await t.q("update private.close_switch set live = true");
  assert.equal((await runClose(io(t), SECRET)).closed, 0, "belum tanggalnya");
  await t.be("admin"); await t.q(`update private.closing set delete_on = ${D}`);
  assert.equal((await runClose(io(t, false), SECRET)).failed, 1, "berkas masih ada: tidak ada yang dihapus");
  await t.be("admin"); assert.equal(await t.one("select count(*)::int from tenants where property_id = $1", [kos]), 1);
  assert.deepEqual(await runClose(io(t), SECRET), { live: true, due: 1, closed: 1, failed: 0 });

  await t.be("admin");
  const tables = await t.q("select c.table_schema s, c.table_name n from information_schema.columns c join information_schema.tables b using (table_schema, table_name) where column_name = 'property_id' and table_schema in ('public', 'private') and b.table_type = 'BASE TABLE'");
  assert.ok(tables.length > 35);
  for (const { s, n } of tables) assert.equal(await t.one(`select count(*)::int from ${s}.${n} where property_id = $1`, [kos]), 0, n);
  assert.equal(await t.one("select count(*)::int from auth.users where id = $1", [OTHER]), 0);
  assert.equal(await t.one("select count(*)::int from auth.users where id = $1", [OWNER]), 1);
  assert.equal(await t.one("select count(*)::int from rooms"), before);
  assert.deepEqual((await t.q("select name from storage.objects")).map((x) => x.name), ["lain/ktp.jpg"]);
  assert.equal(await t.one("select orders -> 0 ->> 'amount' from private.closed_accounts"), "590000");
});

test("penghapusan akun tidak bisa dipanggil dari aplikasi", () => as(db, OWNER, async (t) => {
  for (const who of [OWNER, null]) {
    await t.be(who);
    for (const q of ["select close_count('x')", "select close_next('x', '{}')", "select close_finish('x', gen_random_uuid())"]) await t.refused(q, [], /permission denied/);
  }
}));
