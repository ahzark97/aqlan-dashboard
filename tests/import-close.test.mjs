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
const J = JSON.stringify;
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

run("hapus akun: menunggu tanggalnya dan sakelarnya, lalu semua data kos itu hilang dan kos lain utuh", OTHER, async (t) => {
  await newKos(t);
  await t.q(IMPORT, ["x", J([{ code: "A1", floor: 1 }]), J([{ line: 2, name: "Rina", whatsapp: "6281200000001", room: "A1", start: await day(t, 70), rent: 1500000, deposit: 500000 }])]);
  await t.q("insert into tasks (title, room_id) values ('Lampu', (select id from rooms))");
  await t.q(`insert into expenses (category, category_id, description, period_month, amount) select 'internet', id, 'WiFi', date_trunc('month', ${D})::date, 300000 from expense_categories where builtin = 'internet'`);
  await t.q("insert into facility_items (facility_type_id, room_id) select id, (select id from rooms) from facility_types limit 1");
  const kos = await t.one("select current_property_id()");
  await t.q("select close_ask('Kos Baru', 'pindah')");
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
