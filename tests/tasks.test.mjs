// Tasks and tenant reports (migration 0070). Run: npm test
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());
const D = "(now() at time zone 'Asia/Jakarta')::date";
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]).toString("base64");
const owner = (name, fn) => test(name, () => as(db, OWNER, fn));

async function livedIn(t) {
  await t.q("update document_requirements set level = 'off'");
  await t.be("admin");
  await t.q("update public.subscriptions set comped = true");
  await t.be(OWNER);
  const id = await t.one("insert into tenants (full_name, whatsapp) values ('Rina', '6281200000001') returning id");
  await t.q(`select start_tenancy($1, (select id from rooms where code = '1-1'), 'single', null, ${D} - 40, 1000000, null, 0::smallint, 0, true)`, [id]);
}

owner("staf menambah dan menyelesaikan tugas, tapi tidak mengubah atau menghapusnya", async (t) => {
  await t.be(STAFF);
  await t.q("insert into tasks (title, room_id) values ('Beli lampu', (select id from rooms where code = '1-1'))");
  const id = await t.one("select id from tasks");
  await t.refused("insert into tasks (title, source, kind) values ('Palsu', 'report', 'air')", [], /permission denied/);
  await t.refused("update tasks set status = 'done'", [], /permission denied/);
  await t.q("update tasks set title = 'Lain'");
  await t.q("delete from tasks");
  assert.equal(await t.one("select title from tasks"), "Beli lampu");
  await t.q("select set_task($1, 'done', 'Sudah diganti', $2)", [id, JPG]);
  const x = (await t.q("select status, done_by, done_note, done_photo from tasks"))[0];
  assert.deepEqual(x, { status: "done", done_by: STAFF, done_note: "Sudah diganti", done_photo: JPG });
  await t.q("select set_task($1, 'open')", [id]);
  assert.equal(await t.one("select done_at from tasks"), null);
  await t.be(STRANGER);
  assert.equal(await t.one("select count(*)::int from tasks"), 0);
  await t.refused("select set_task($1, 'done')", [id], /Tidak diizinkan/);
});

owner("tugas rutin: selesai membuat yang berikutnya sekali saja, tidak di masa lalu", async (t) => {
  await t.q(`insert into tasks (title, due_on, repeat) values ('Kuras toren', ${D} - 100, 'month')`);
  await t.refused("insert into tasks (title, repeat) values ('Tanpa tanggal', 'week')", [], /check constraint/);
  const id = await t.one("select id from tasks");
  await t.q("select set_task($1, 'done')", [id]);
  await t.q("select set_task($1, 'open')", [id]);
  await t.q("select set_task($1, 'done')", [id]);
  const next = await t.q(`select due_on > ${D} and due_on <= ${D} + 31 as soon, repeat from tasks where status = 'open'`);
  assert.deepEqual(next, [{ soon: true, repeat: "month" }]);
});

owner("laporan penghuni: mati dari awal, dan mati lagi langsung menutup tautannya", async (t) => {
  await livedIn(t);
  assert.equal(await t.one("select count(*)::int from report_links"), 0);
  await t.q("select set_reports(true)");
  const code = await t.one("select l.code from report_links l join rooms r on r.id = l.room_id where r.code = '1-1'");
  const empty = await t.one("select l.code from report_links l join rooms r on r.id = l.room_id where r.code = '1-2'");
  await t.be(null);
  assert.equal(await t.one("select report_open($1)", [empty]), null, "kamar kosong");
  assert.deepEqual((await t.one("select report_open($1)", [code])).reports, []);
  await t.refused("select report_send($1, 'air', 'abc')", [code], /5 sampai 80/);
  await t.refused("select report_send($1, 'uang', 'Keran bocor')", [code], /Pilih jenis/);
  await t.refused("select report_send($1, 'air', 'Keran bocor', 'bukan foto')", [code], /check constraint/);
  await t.q("select report_send($1, 'air', 'Keran bocor', $2)", [code, JPG]);
  for (let i = 0; i < 4; i++) await t.q("select report_send($1, 'air', 'Keran bocor lagi')", [code]);
  await t.refused("select report_send($1, 'air', 'Keran bocor lagi')", [code], /sudah banyak/);
  await t.refused("select * from tasks", [], /permission denied/);
  await t.refused("select * from report_links", [], /permission denied/);
  const seen = (await t.one("select report_open($1)", [code])).reports;
  assert.equal(seen.length, 5);
  assert.ok(!JSON.stringify(seen).includes(JPG) && !JSON.stringify(seen).includes("Rina"));
  await t.be(STAFF);
  assert.equal(await t.one("select count(*)::int from tasks where source = 'report'"), 5);
  assert.equal(await t.one("select count(*)::int from report_links"), 0);
  await t.refused("select set_reports(false)", [], /Tidak diizinkan/);
  await t.be(OWNER);
  await t.q("select new_report_link((select id from rooms where code = '1-1'))");
  await t.be(null);
  assert.equal(await t.one("select report_open($1)", [code]), null, "QR lama");
  await t.be(OWNER);
  const now = await t.one("select l.code from report_links l join rooms r on r.id = l.room_id where r.code = '1-1'");
  await t.q("select set_reports(false)");
  await t.be(null);
  assert.equal(await t.one("select report_open($1)", [now]), null);
  await t.refused("select report_send($1, 'air', 'Keran bocor')", [now], /tidak berlaku/);
});

owner("laporan penghuni hanya untuk paket Pro", async (t) => {
  await t.be("admin");
  await t.q("update public.subscriptions set comped = false, plan = 'free', trial_until = null, paid_until = null");
  await t.be(OWNER);
  await t.refused("select set_reports(true)", [], /paket Pro/);
});

owner("tugas untuk satu orang: hanya orang di tim ini, ikut ke tugas berikutnya, dan lepas saat ia berhenti", async (t) => {
  await t.q(`insert into tasks (title, due_on, repeat, for_id) values ('Kuras toren', ${D} - 3, 'month', $1)`, [STAFF]);
  assert.equal(await t.one("select tip_facts() ->> 'given'"), "true");
  await t.refused("insert into tasks (title, for_id) values ('Salah kos', $1)", [STRANGER], /tidak ada di tim/);
  await t.be(STAFF);
  assert.deepEqual((await t.q("select name, active from team_names()")).map((x) => x.name), ["Pemilik Uji", "Staf Uji"]);
  await t.q("update tasks set for_id = null");
  assert.equal(await t.one("select for_id from tasks"), STAFF, "staf tidak bisa membagi ulang");
  await t.q("select set_task((select id from tasks), 'done')");
  assert.deepEqual(await t.q("select status, for_id from tasks order by due_on"), [{ status: "done", for_id: STAFF }, { status: "open", for_id: STAFF }]);
  await t.be(STRANGER);
  assert.deepEqual(await t.q("select * from team_names()"), []);
  await t.be(OWNER);
  await t.q("select remove_staff($1)", [STAFF]);
  assert.deepEqual(await t.q("select status, for_id from tasks order by due_on"), [{ status: "done", for_id: STAFF }, { status: "open", for_id: null }]);
  await t.refused("update tasks set for_id = $1 where status = 'open'", [STAFF], /tidak ada di tim/);
  assert.deepEqual((await t.q("select active from team_names()")).map((x) => x.active), [true, false]);
});

const pro = async (t) => { await t.be("admin"); await t.q("update public.subscriptions set comped = true"); await t.be(OWNER); };
owner("siapa mengerjakan apa: diatur pemilik, laporan penghuni langsung ke orangnya, lepas saat ia berhenti", async (t) => {
  await livedIn(t);
  await t.refused("select set_job_people($1, null, null, null)", [STRANGER], /tidak ada di tim/);
  await t.refused("select set_job_people(null, $1, null, null)", [STAFF], /hanya untuk pemilik atau admin/);
  assert.equal(await t.one("select tip_facts() ->> 'jobs'"), "false");
  await t.q("select set_job_people(null, $1, null, $2)", [OWNER, STAFF]);
  assert.equal(await t.one("select tip_facts() ->> 'jobs'"), "true");
  await t.q("select set_reports(true)");
  const code = await t.one("select l.code from report_links l join rooms r on r.id = l.room_id where r.code = '1-1'");
  await t.be(null);
  await t.q("select report_send($1, 'air', 'Keran bocor')", [code]);
  await t.be(STAFF);
  assert.deepEqual(await t.q("select job, for_id from tasks"), [{ job: "repair", for_id: STAFF }]);
  assert.equal(await t.one("select person from job_people() where job = 'money'"), OWNER);
  await t.refused("select set_job_people(null, null, null, null)", [], /Tidak diizinkan/);
  await t.refused("update task_people set person = null", [], /permission denied/);
  await t.be(STRANGER);
  assert.deepEqual(await t.q("select * from job_people()"), []);
  await t.be(OWNER);
  await t.q("select remove_staff($1)", [STAFF]);
  assert.equal(await t.one("select person from job_people() where job = 'repair'"), null);
  assert.equal(await t.one("select for_id from tasks"), null);
});

owner("tugas keuangan: hanya pemilik, admin, orangnya, dan penulisnya", async (t) => {
  await pro(t);
  await t.q(`insert into tasks (title, job, due_on, repeat) values ('Bayar listrik', 'money', ${D}, 'month'), ('Sapu', 'clean', null, null)`);
  const id = await t.one("select id from tasks where job = 'money'");
  await t.be(STAFF);
  assert.deepEqual((await t.q("select title from tasks")).map((x) => x.title), ["Sapu"]);
  await t.refused("select set_task($1, 'done')", [id], /sudah tidak ada/);
  await t.q("insert into tasks (title, job) values ('Bayar tukang', 'money')");
  assert.equal(await t.one("select count(*)::int from tasks where job = 'money'"), 1, "yang ditulis sendiri");
  await t.be("admin");
  await t.q("update profiles set staff_role = 'admin' where id = $1", [STAFF]);
  await t.be(STAFF);
  assert.equal(await t.one("select count(*)::int from tasks where job = 'money'"), 2);
  await t.be(OWNER);
  await t.q("select set_job_people(null, $1, null, null)", [STAFF]);
  await t.q("select set_task($1, 'done')", [id]);
  assert.equal(await t.one("select job from tasks where title = 'Bayar listrik' and status = 'open'"), "money", "berikutnya sama jenisnya");
  await t.be("admin");
  await t.q("update profiles set staff_role = 'caretaker' where id = $1", [STAFF]);
  await t.be(OWNER);
  assert.equal(await t.one("select person from job_people() where job = 'money'"), null, "ganti peran");
});

owner("pembagian tugas hanya untuk paket Pro", async (t) => {
  await t.be("admin");
  await t.q("update public.subscriptions set comped = false, plan = 'free', trial_until = null, paid_until = null");
  await t.be(OWNER);
  await t.refused("select set_job_people(null, null, null, null)", [], /paket Pro/);
});
