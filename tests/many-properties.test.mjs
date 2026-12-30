// One login, several properties (0098, docs/JURAGAN-SPEC.md). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db, tables;
before(async () => {
  db = await openDb();
  await db.query("update private.signup_hold set hold = false");
  tables = (await db.query("select c.table_name n from information_schema.columns c join information_schema.tables b using (table_schema, table_name) where column_name = 'property_id' and table_schema = 'public' and b.table_type = 'BASE TABLE' order by 1")).rows.map((r) => r.n);
});
after(() => db.close());

const uid = (n) => `00000000-0000-0000-0000-0000000001${String(n).padStart(2, "0")}`;
// The property the app says it is showing.
const at = (t, kos) => t.q("select set_config('request.headers', $1, true)", [kos === undefined ? "" : JSON.stringify({ "x-kozin-kos": kos })]);
const here = (t) => t.one("select current_property_id()");
// Another property, set up by its own owner, with one room, tenant and rent bill.
async function property(t, n, category = "kos") {
  await t.be("admin"); await at(t);
  await t.q("insert into auth.users (id, email) values ($1, $2)", [uid(n), `p${n}@example.test`]);
  await t.be(uid(n));
  const kos = await t.one("select create_kos($1, 'Pemilik Lain', true)", [`Properti ${n}`]);
  await t.be("admin"); await t.q("update property_settings set business_category = $2 where property_id = $1", [kos, category]); await t.be(uid(n));
  const room = await t.one("insert into rooms (code, floor) values ('1-2', 1) returning id");
  const tenant = await t.one("insert into tenants (full_name, whatsapp) values ($1, '6281200000000') returning id", [`Penghuni ${n}`]);
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', $2, $3, now())", [tenant, `uji/${n}.jpg`, uid(n)]);
  await t.q("select start_tenancy($1, $2, 'single', null, (now() at time zone 'Asia/Jakarta')::date, 1000000, null, 0::smallint, 0, false)", [tenant, room]);
  return { kos, room, tenant };
}
const join = async (t, person, kos, o = {}) => {
  await t.be("admin");
  const v = { role: "owner", staff_role: "caretaker", sees_finance: false, active: true, ...o };
  await t.q("insert into private.memberships (person, property_id, role, staff_role, sees_finance, active) values ($1, $2, $3, $4, $5, $6)", [person, kos, v.role, v.staff_role, v.sees_finance, v.active]);
};
const rights = (t) => t.q("select is_owner() o, is_staff() s, manages() m, sees_finance() f, sees_tenants() n").then((r) => r[0]);
const owner = (name, fn) => test(name, () => as(db, OWNER, fn));

owner("tanpa pilihan: properti pertama, seperti biasa; dengan pilihan: properti itu saja", async (t) => {
  const home = await here(t), b = await property(t, 1);
  await join(t, OWNER, b.kos);
  await t.be(OWNER);
  for (const none of [undefined, ""]) { await at(t, none); assert.equal(await here(t), home); }
  await at(t, home); assert.equal(await here(t), home);
  await at(t, b.kos); assert.equal(await here(t), b.kos);
  assert.deepEqual((await t.q("select full_name from tenants")).map((x) => x.full_name), ["Penghuni 1"]);
  for (const n of tables.filter((n) => n !== "profiles")) assert.equal(await t.one(`select count(*)::int from ${n} where property_id <> $1`, [b.kos]).catch((e) => { throw new Error(`${n}: ${e.message}`); }), 0, n);
  assert.equal(await t.one("select my_plan() ->> 'property'"), b.kos);
});

owner("properti orang lain, yang dihentikan, atau pilihan ngawur: tidak ada apa-apa, bukan properti pertama", async (t) => {
  const b = await property(t, 1), c = await property(t, 2);
  await join(t, OWNER, c.kos, { active: false });
  await t.be(OWNER);
  for (const wrong of [b.kos, c.kos, "x", "' or true --", uid(99)]) {
    await at(t, wrong);
    assert.equal(await here(t), null, wrong);
    assert.deepEqual(await rights(t), { o: false, s: false, m: false, f: false, n: false });
    for (const n of ["rooms", "tenants", "invoices", "property_settings"]) assert.equal(await t.one(`select count(*)::int from ${n}`), 0, n);
    await t.refused("insert into rooms (code, floor) values ('9-9', 9)");
  }
});

owner("kamar 1-2 di dua properti: yang satu tidak bisa disentuh dari yang lain", async (t) => {
  const b = await property(t, 1), c = await property(t, 2);
  await join(t, OWNER, b.kos); await join(t, OWNER, c.kos);
  await t.be(OWNER); await at(t, b.kos);
  await t.q("update rooms set notes = 'diubah dari B' where id = $1", [c.room]);
  await t.refused("insert into tasks (title, room_id) values ('Lampu', $1)", [c.room], /tidak ditemukan/);
  await t.refused("select record_payment((select id from invoices where tenancy_id in (select id from tenancies where room_id = $1)), 1000, current_date)", [c.room]);
  await t.refused("insert into tenants (full_name, whatsapp, property_id) values ('Salah', '6281200000001', $1)", [c.kos]);
  await at(t, c.kos);
  assert.equal(await t.one("select notes from rooms"), null);
  assert.equal(await t.one("select count(*)::int from tasks"), 0);
});

owner("peran per properti: pemilik di sini, staf di sana", async (t) => {
  const [a, b, c, d] = [await property(t, 1), await property(t, 2), await property(t, 3), await property(t, 4)];
  await join(t, OWNER, a.kos, { role: "staff", staff_role: "cleaner" });
  await join(t, OWNER, b.kos, { role: "staff" });
  await join(t, OWNER, c.kos, { role: "staff", sees_finance: true });
  await join(t, OWNER, d.kos, { role: "staff", staff_role: "admin" });
  await t.be(OWNER);
  const no = { o: false, s: true, m: false, f: false, n: false };
  for (const [k, want] of [[a, no], [b, { ...no, n: true }], [c, { ...no, n: true, f: true }], [d, { ...no, n: true, f: true, m: true }]]) { await at(t, k.kos); assert.deepEqual(await rights(t), want); }
  await at(t, a.kos); assert.equal(await t.one("select count(*)::int from tenants"), 0);
  await at(t, b.kos); assert.equal(await t.one("select count(*)::int from payments"), 0); await t.refused("select set_staff_role($1, 'admin')", [OWNER], /Tidak diizinkan/);
  await at(t); assert.equal((await rights(t)).o, true);
});

owner("8 properti campur kos dan kontrakan, masing-masing sendiri", async (t) => {
  const home = await here(t), all = [];
  for (let n = 1; n <= 7; n++) { const p = await property(t, n, n > 1 ? "kontrakan" : "kos"); await join(t, OWNER, p.kos); all.push(p); }
  await t.be(OWNER);
  for (const [i, p] of all.entries()) {
    await at(t, p.kos);
    assert.deepEqual([await t.one("select count(*)::int from rooms"), await t.one("select full_name from tenants"), await t.one("select my_plan() ->> 'category'")], [1, `Penghuni ${i + 1}`, i ? "kontrakan" : "kos"]);
  }
  await at(t); assert.equal(await here(t), home);
  await t.be("admin"); assert.equal(await t.one("select count(*)::int from private.people where id = $1", [OWNER]), 8);
});

owner("tim dan batas staf menghitung orang dari properti lain juga", async (t) => {
  const b = await property(t, 1);
  await join(t, STAFF, b.kos, { role: "staff" });
  await t.be(uid(1));
  assert.deepEqual((await t.q("select name from team_names()")).map((x) => x.name), ["Pemilik Lain", "Staf Uji"]);
  assert.equal(await t.one("select close_facts() ->> 'staff'"), "1");
  await t.q("select set_job_people($1, null, null, null)", [STAFF]);
  await t.refused("select set_job_people(null, $1, null, null)", [STAFF], /pemilik atau admin/);
  await t.refused("select set_job_people($1, null, null, null)", [OWNER], /tidak ada di tim/);
  await t.be("admin");
  for (const n of [2, 3, 4]) await t.q("insert into auth.users (id) values ($1)", [uid(n)]);
  const home = await t.one("select id from properties where founding");
  await t.q("update subscriptions set comped = true where property_id = $1", [home]);
  for (const n of [2, 3, 4]) await t.q("insert into profiles (id, full_name, role, property_id) values ($1, 'Staf', 'staff', $2)", [uid(n), home]);
  for (const n of [2, 3]) await join(t, uid(n), b.kos, { role: "staff" });
  await t.refused("insert into private.memberships (person, property_id, role) values ($1, $2, 'staff')", [uid(4), b.kos], /paling banyak 3 staf/);
  await t.refused("insert into private.memberships (person, property_id, role) values ($1, $2, 'staff')", [STAFF, home], /sudah ada di properti ini/);
});

owner("satu properti dihapus: login, dan properti lainnya, tetap ada", async (t) => {
  const b = await property(t, 1), c = await property(t, 2);
  const [P, Q] = [uid(1), uid(2)];
  // P owns b (their first) and c, and once worked somewhere else.
  await join(t, P, c.kos);
  await join(t, P, await t.one("select id from properties where founding"), { role: "staff", active: false });
  // Q's first is c; they help at b.
  await join(t, Q, b.kos, { role: "staff", staff_role: "admin" });
  await t.q("insert into private.notices (property_id, kind, key) values ($1, 'signup', 'uji') on conflict do nothing", [c.kos]);
  const notices = await t.one("select count(*)::int from private.notices where kind = 'staff'");
  await t.q("update private.close_switch set live = true");
  await t.q("insert into private.closing (property_id, delete_on, reason) values ($1, current_date - 1, 'coba')", [b.kos]);
  await t.q("create or replace function private.check_alert_secret(p_secret text) returns void language sql as 'select'");
  assert.equal(await t.one("select close_finish('x', $1)", [b.kos]), true);
  assert.equal(await t.one("select count(*)::int from properties where id = $1", [b.kos]), 0);
  assert.equal(await t.one("select count(*)::int from private.memberships where property_id = $1", [b.kos]), 0);
  assert.equal(await t.one("select count(*)::int from auth.users where id in ($1, $2)", [P, Q]), 2);
  assert.equal(await t.one("select count(*)::int from private.notices where kind = 'staff'"), notices, "pindah bukan staf baru");
  await t.be(P); assert.equal(await here(t), c.kos); assert.equal((await rights(t)).o, true);
  assert.equal(await t.one("select full_name from tenants"), "Penghuni 2");
  // The last one too: then the login of whoever belongs nowhere else goes, and
  // someone whose work is still in another kos stays, without access.
  await t.be("admin");
  await t.q("insert into private.closing (property_id, delete_on, reason) values ($1, current_date - 1, 'coba')", [c.kos]);
  assert.equal(await t.one("select close_finish('x', $1)", [c.kos]), true);
  assert.deepEqual((await t.q("select id from auth.users where id in ($1, $2)", [P, Q])).map((x) => x.id), [P]);
  await t.be(P); assert.equal(await here(t), null);
});

owner("daftar properti tidak bisa dibaca atau diisi dari aplikasi, dan login dua langkah tetap berlaku", async (t) => {
  const b = await property(t, 1);
  await join(t, OWNER, b.kos);
  for (const who of [OWNER, STAFF, STRANGER, null]) {
    await t.be(who);
    for (const q of ["select * from private.memberships", "select * from private.people", "select * from private.me()", "insert into private.memberships (person, property_id, role) select gen_random_uuid(), gen_random_uuid(), 'owner'"]) await t.refused(q, [], /permission denied/);
  }
  await t.be("admin"); await t.q("insert into auth.mfa_factors (user_id, status) values ($1, 'verified')", [OWNER]);
  await t.be(OWNER); await at(t, b.kos);
  assert.equal(await here(t), null);
  await t.q("select set_config('test.aal', 'aal2', true)");
  assert.equal(await here(t), b.kos);
});

// Step 2 (0099): adding and switching.
const juragan = async (t, kos) => { await t.be("admin"); await t.q("update subscriptions set plan = 'juragan', comped = true where property_id = $1", [kos]); await t.be(OWNER); };
owner("tambah properti: sampai 8, langsung siap dipakai, dan hanya dengan Juragan", async (t) => {
  const home = await here(t);
  await t.be("admin"); await t.q("update subscriptions set plan = 'pro', comped = true where property_id = $1", [home]); await t.be(OWNER);
  await t.refused("select add_property('Kos Dua')", [], /paket Juragan/);
  assert.equal(await t.one("select my_places() ->> 'may_add'"), "false");
  await juragan(t, home);
  assert.equal(await t.one("select tip_facts() ->> 'one_property'"), "true");
  await t.refused("select add_property(' x ')", [], /Isi nama properti/);
  const kos = await t.one("select add_property('Kos Dua')");
  await t.refused("select add_property(' kos dua ')", [], /nama ini/);
  assert.equal(await here(t), home, "tidak pindah sendiri");
  await at(t, kos);
  assert.deepEqual([await here(t), (await rights(t)).o, await t.one("select can_write()"), await t.one("select property_name from property_settings")], [kos, true, true, "Kos Dua"]);
  for (const [n, min] of [["document_requirements", 6], ["expense_categories", 8], ["facility_types", 9]]) assert.ok(await t.one(`select count(*)::int from ${n}`) >= min, n);
  await t.q("insert into rooms (code, floor) values ('1-1', 1)");
  await at(t);
  for (let n = 3; n <= 8; n++) await t.q("select add_property($1)", [`Properti ${n}`]);
  await t.refused("select add_property('Yang kesembilan')", [], /paling banyak 8/);
  const p = await t.one("select my_places()");
  assert.deepEqual([p.list.length, p.list[0].id, p.may_add, p.me.role, p.me.property], [8, home, false, "owner", home]);
  assert.equal(await t.one("select tip_facts() ->> 'one_property'"), "false");
});

owner("daftar properti: peran masing-masing, dan yang dihentikan tidak ada", async (t) => {
  const b = await property(t, 1), c = await property(t, 2);
  await join(t, OWNER, b.kos, { role: "staff", staff_role: "cleaner" }); await join(t, OWNER, c.kos, { active: false });
  await t.be(OWNER); await at(t, b.kos);
  const p = await t.one("select my_places()");
  assert.deepEqual(p.list.map((x) => x.role), ["owner", "staff"]);
  assert.deepEqual([p.me.property, p.me.role, p.me.staff_role], [b.kos, "staff", "cleaner"]);
  await at(t, c.kos); const gone = await t.one("select my_places()");
  assert.equal(gone.me, null); assert.equal(gone.list.length, 2);
  await t.be(STRANGER); assert.deepEqual((await t.one("select my_places()")).list, []);
  await t.be(null); await t.refused("select my_places()", [], /permission denied/); await t.refused("select add_property('x')", [], /permission denied/);
});

owner("berkas: menurut foldernya, bukan menurut properti yang sedang dibuka", async (t) => {
  const home = await here(t), b = await property(t, 1), c = await property(t, 2);
  await join(t, OWNER, b.kos, { role: "staff" }); await join(t, STAFF, b.kos, { role: "staff", staff_role: "admin" });
  await t.be("admin");
  for (const [bucket, name] of [["tenant-docs", "lama/ktp.jpg"], ["tenant-docs", `${home}/ktp.jpg`], ["tenant-docs", `${b.kos}/ktp.jpg`], ["tenant-docs", `${c.kos}/ktp.jpg`], ["facility-photos", `${home}/a.jpg`], ["facility-photos", `${b.kos}/b.jpg`], ["facility-photos", `${c.kos}/c.jpg`], ["payment-proofs", `${b.kos}/p.jpg`], ["kos-logo", `${b.kos}/l.png`]]) await t.q("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
  const seen = async () => (await t.q("select name from storage.objects")).map((x) => x.name.replace(home, "A").replace(b.kos, "B").replace(c.kos, "C")).sort();
  for (const kos of [undefined, home, b.kos]) { // the same whatever is on screen
    await t.be(OWNER); await at(t, kos);
    assert.deepEqual(await seen(), ["A/a.jpg", "A/ktp.jpg", "B/b.jpg", "B/l.png", "lama/ktp.jpg"]);
    await t.be(STAFF);
    assert.deepEqual(await seen(), ["A/a.jpg", "B/b.jpg", "B/l.png", "B/p.jpg"]);
  }
  await t.be(OWNER);
  await t.refused("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1)", [`${b.kos}/x.jpg`]);
  await t.refused("insert into storage.objects (bucket_id, name) values ('facility-photos', $1)", [`${c.kos}/x.jpg`]);
  await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1)", [`${home}/x.jpg`]);
  await t.be(STRANGER); assert.deepEqual(await seen(), []);
});

// Step 3 (0100): one subscription for all of them.
const D = "(now() at time zone 'Asia/Jakarta')::date";
const plan = (t, kos, set) => t.be("admin").then(() => t.q(`update subscriptions set ${set} where property_id = $1`, [kos]));
const states = async (t) => { await t.be("admin"); return Object.fromEntries((await t.q(`select s.property_name n, b.plan, b.comped, b.paid_until - ${D} as days, private.kos_can_write(b.property_id) w, b.follows is null as main from subscriptions b join property_settings s on s.property_id = b.property_id where s.property_name <> 'Lain'`)).map(({ n, ...r }) => [n, r])); };
// An ordinary owner with Juragan paid for 20 more days and two extra properties.
async function three(t) {
  const home = await here(t);
  await t.be("admin"); await t.q("update property_settings set property_name = 'Satu' where property_id = $1", [home]);
  await plan(t, home, `plan = 'juragan', comped = false, trial_until = null, paid_until = ${D} + 20, monthly_rate = 119000`);
  await t.be(OWNER);
  return { home, b: await t.one("select add_property('Dua')"), c: await t.one("select add_property('Tiga')") };
}
const PAY = "select public.subscription_start('rahasia-uji', $1, 1, $2, false)";
const settle = async (t, order, amount) => { await t.be(null); return t.one("select public.subscription_settle('rahasia-uji', $1, 'settlement', $2, $3, 'QRIS', now(), false)", [order, "trx-" + order, amount]); };
const gateway = async (t) => { await t.be("admin"); await t.q("insert into private.app_secrets (name, sha256_hex) values ('gateway', encode(sha256(convert_to('rahasia-uji', 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex"); await t.be(OWNER); };

owner("satu pembayaran untuk semua, dari properti mana pun", async (t) => {
  const { home, b } = await three(t); await gateway(t);
  assert.deepEqual(await states(t), { Satu: { plan: "juragan", comped: false, days: 20, w: true, main: true }, Dua: { plan: "juragan", comped: false, days: 20, w: true, main: false }, Tiga: { plan: "juragan", comped: false, days: 20, w: true, main: false } });
  await t.be(OWNER); await at(t, b);
  assert.equal(await t.one("select property_id from subscriptions"), home, "halaman Langganan menunjukkan langganan utama");
  const { order_id } = await t.one(PAY, ["juragan", 119000]);
  assert.equal(await settle(t, order_id, 119000), "paid");
  const s = await states(t); for (const n of ["Satu", "Dua", "Tiga"]) assert.ok(s[n].w && s[n].days >= 48, `${n}: ${s[n].days}`);
  assert.equal(s.Satu.days, s.Tiga.days);
  await t.be(OWNER); assert.equal(await t.one("select count(*)::int from subscription_orders"), 1);
});

owner("habis: semuanya hanya bisa dilihat, tidak ada yang hilang; pengingatnya satu", async (t) => {
  const { home, b } = await three(t);
  await t.be(OWNER); await at(t, b); await t.q("insert into rooms (code, floor) values ('1-1', 1)");
  await plan(t, home, `paid_until = ${D} + 3`);
  await t.q("create or replace function private.check_alert_secret(p_secret text) returns void language sql as 'select'");
  await t.q("update private.notices set sent_at = now()"); await t.q("select notice_claim('x')");
  assert.ok(await t.one("select count(*)::int from private.notices where kind like 'ending%'") <= 1);
  await plan(t, home, `paid_until = ${D} - 1`);
  assert.deepEqual(Object.values(await states(t)).map((x) => x.w), [false, false, false]);
  await t.be(OWNER); await at(t, b);
  assert.equal(await t.one("select count(*)::int from rooms"), 1);
  await t.refused("insert into rooms (code, floor) values ('1-2', 1)");
  await t.refused("select add_property('Empat')", [], /paket Juragan/);
  assert.equal(await t.one("select my_plan() ->> 'left_out'"), "false");
});

owner("turun ke Pro: satu tetap aktif, pemilik memilih yang mana, sekali dalam 30 hari", async (t) => {
  const { home, b, c } = await three(t); await gateway(t);
  await t.be(OWNER); await at(t, home); await t.q("insert into rooms (code, floor) values ('7-7', 7)");
  const { order_id } = await t.one(PAY, ["pro", 79000]);
  assert.equal(await settle(t, order_id, 79000), "paid");
  let s = await states(t);
  assert.deepEqual([s.Satu.plan, s.Satu.w, s.Dua.w, s.Tiga.w], ["pro", true, false, false]);
  await t.be(OWNER); await at(t, b); assert.equal(await t.one("select my_plan() ->> 'left_out'"), "true");
  await t.q("select make_main($1)", [b]);
  s = await states(t);
  assert.deepEqual([s.Dua.plan, s.Dua.w, s.Dua.main, s.Satu.w, s.Tiga.w], ["pro", true, true, false, false]);
  await t.be(OWNER); await at(t, home);
  assert.equal(await t.one("select count(*)::int from rooms where code = '7-7'"), 1, "datanya tetap ada");
  assert.equal(await t.one("select count(*)::int from subscription_orders"), 1, "riwayat pembayaran ikut");
  await t.refused("select make_main($1)", [c], /bisa diganti lagi mulai/);
  // Back to Juragan: all of them open again.
  const again = await t.one(PAY, ["juragan", 119000]); assert.equal(await settle(t, again.order_id, 119000), "paid");
  assert.deepEqual(Object.values(await states(t)).map((x) => x.w), [true, true, true]);
  await t.be(OWNER); await t.q("select make_main($1)", [c]); // free to choose with Juragan
});

owner("pindah ke Free: hanya yang muat, dan bukan oleh orang lain", async (t) => {
  const { kos: home } = await property(t, 9), P = uid(9);
  await plan(t, home, `plan = 'juragan', comped = false, trial_until = null, paid_until = ${D} + 5`);
  await t.be(P); const b = await t.one("select add_property('Dua')");
  await plan(t, home, `paid_until = ${D} - 1`);
  await t.be(P); await at(t, b); await t.q("select choose_free_plan()");
  await t.be("admin"); const w = (k) => t.one("select private.kos_can_write($1)", [k]);
  assert.deepEqual([await w(home), await w(b)], [true, false]);
  await t.q("insert into rooms (code, floor, property_id) select '9-' || g, 9, $1 from generate_series(1, 11) g", [b]);
  await t.be(P); await t.refused("select make_main($1)", [b], /11 kamar/);
  const other = await property(t, 5); await t.be(P); await t.refused("select make_main($1)", [other.kos], /Tidak diizinkan/); await t.refused("select make_main($1)", [home], /Tidak diizinkan/);
  await join(t, uid(5), b); // owner of an extra property only: sees it, can't pay for or steer the plan
  await gateway(t); await t.be(uid(5)); await at(t, b);
  await t.refused("select make_main($1)", [b], /Tidak diizinkan/); await t.refused(PAY, ["pro", 79000], /Not allowed/); await t.refused("select choose_free_plan()", [], /Not allowed/);
});

owner("properti utama dihapus: sisa harinya ikut ke properti lain", async (t) => {
  const { home, b, c } = await three(t); await gateway(t);
  const { order_id } = await t.one(PAY, ["juragan", 119000]); await settle(t, order_id, 119000);
  await t.be(OWNER); assert.equal(await t.one("select close_facts() ->> 'paid_until'"), null, "tidak ada yang hangus");
  await t.be("admin"); await t.q("update properties set founding = false where id = $1", [home]); await t.q("update subscriptions set created_at = now() - interval '1 day' where property_id = $1", [b]);
  const days = (await states(t)).Satu.days;
  await t.q("update private.close_switch set live = true"); await t.q("insert into private.closing (property_id, delete_on, reason) values ($1, current_date - 1, 'coba')", [home]);
  await t.q("create or replace function private.check_alert_secret(p_secret text) returns void language sql as 'select'");
  assert.equal(await t.one("select close_finish('x', $1)", [home]), true);
  const s = await states(t);
  assert.deepEqual([Object.keys(s).length, s.Dua.main, s.Dua.days, s.Dua.plan, s.Tiga.w, s.Tiga.main], [2, true, days, "juragan", true, false]);
  await t.be(OWNER); await at(t); assert.ok([b, c].includes(await here(t)));
});
