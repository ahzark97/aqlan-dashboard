// The daily deletion of former tenants' ID photos: made-up tenants, the real
// database rules, and a stand-in for the private file bucket.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STRANGER as OTHER } from "./db.mjs";
import { runPurge } from "../supabase/functions/doc-purge/purge.ts";

const SECRET = "rahasia-uji";
const TODAY = "(now() at time zone 'Asia/Jakarta')::date";
let db;
before(async () => {
  db = await openDb();
  await db.query("update private.signup_hold set hold = false");
  await db.query("insert into private.app_secrets values ('alert', encode(sha256(convert_to($1, 'UTF8')), 'hex')) on conflict (name) do update set sha256_hex = excluded.sha256_hex", [SECRET]);
});
after(() => db.close());

const inTest = (fn) => as(db, "admin", async (t) => fn(t, helpers(t)));

function helpers(t) {
  let n = 0;
  const kosOf = (who) => t.one("select property_id from public.profiles where id = $1", [who]);
  // A tenant with ID photos and stays: [status, start, end], SQL dates.
  async function tenant(name, stays, { files = ["ktp_tenant"], who = OWNER } = {}) {
    await t.be("admin");
    // Past the access rules, but as this owner, for the triggers that ask.
    await t.q("select set_config('request.jwt.claim.sub', $1, true)", [who]);
    const kos = await kosOf(who);
    const id = await t.one("insert into public.tenants (full_name, whatsapp, property_id) values ($1, '6281200000000', $2) returning id", [name, kos]);
    for (const [i, type] of files.entries()) {
      const path = `${kos}/${id}/${i}-${type}.jpg`;
      await t.q("insert into public.tenant_documents (tenant_id, doc_type, storage_path, property_id, verified_by, verified_at) values ($1, $2, $3, $4, $5, now())", [id, type, path, kos, who]);
      await t.q("insert into storage.objects (bucket_id, name) values ('tenant-docs', $1)", [path]);
    }
    for (const [status, start, end] of stays) {
      const room = await t.one("insert into public.rooms (code, floor, property_id) values ($1, 9, $2) returning id", [`9-${++n}`, kos]);
      await t.q(`insert into public.tenancies (tenant_id, room_id, status, start_date, end_date, monthly_rate, property_id) values ($1, $2, $3, ${start}, ${end}, 1000000, $4)`, [id, room, status, kos]);
    }
    return id;
  }
  // The job signs in as service_role, as the Edge Function does.
  const job = async () => { await t.be("admin"); await t.exec("set local role service_role"); };
  const calls = { removed: [] };
  const io = (over = {}) => ({
    async rpc(fn, args) {
      const names = Object.keys(args);
      await job();
      await t.exec("savepoint r");
      try {
        const data = await t.one(`select public.${fn}(${names.map((k, i) => `${k} => $${i + 1}`).join(", ")})`, names.map((k) => args[k]));
        return { data, error: null };
      } catch (e) {
        await t.exec("rollback to savepoint r");
        return { data: null, error: { message: e.message } };
      }
    },
    async remove(paths) {
      await t.be("admin");
      calls.removed.push(...paths);
      await t.q("delete from storage.objects where bucket_id = 'tenant-docs' and name = any($1)", [paths]);
      return { error: null };
    },
    ...over,
  });
  const live = async (on = true) => { await t.be("admin"); await t.q("update private.doc_purge_switch set live = $1", [on]); };
  const left = async (id) => {
    await t.be("admin");
    return [
      await t.one("select count(*)::int from public.tenant_documents where tenant_id = $1", [id]),
      await t.one("select count(*)::int from storage.objects where name like '%/' || $1 || '/%'", [id]),
    ];
  };
  return { tenant, io, live, left, calls, kosOf, job };
}

const LONG_AGO = `${TODAY} - 400`;
const DUE = `(${TODAY} - interval '3 months')::date - 3`; // 3 days of slack around short months
const gone = ["ended", LONG_AGO, DUE];

test("yang jatuh tempo dihapus: foto, catatannya, lalu dicatat; penghuninya tetap ada", () =>
  inTest(async (t, h) => {
    const id = await h.tenant("Lama", [gone], { files: ["ktp_tenant", "kk"] });
    await h.live();
    const r = await runPurge(h.io(), SECRET);
    assert.deepEqual(r, { live: true, due: { tenants: 1, files: 2 }, deleted: { tenants: 1, files: 2 }, failed: 0, stopped: false });
    assert.deepEqual(await h.left(id), [0, 0]);
    assert.equal(await t.one("select count(*)::int from public.tenants where id = $1", [id]), 1);
    const [log] = await t.q("select tenant_name, files, purged_by, property_id, moved_out is not null as dated, room_code from public.doc_purge_log");
    assert.deepEqual(log, { tenant_name: "Lama", files: 2, purged_by: null, property_id: await h.kosOf(OWNER), dated: true, room_code: "9-1" });
  }));

test("belum dinyalakan, atau diminta menghitung saja: hanya angka, tidak ada yang hilang", () =>
  inTest(async (t, h) => {
    const id = await h.tenant("Lama", [gone]);
    const counted = { live: false, due: { tenants: 1, files: 1 }, deleted: { tenants: 0, files: 0 }, failed: 0, stopped: false };
    assert.deepEqual(await runPurge(h.io(), SECRET), counted); // off is the default
    await h.live();
    assert.deepEqual(await runPurge(h.io(), SECRET, { dry: true }), counted);
    await h.live(false);
    // Off also means the database doesn't hand out file names.
    assert.equal((await h.io().rpc("doc_purge_next", { p_secret: SECRET, p_skip: [] })).data, null);
    assert.deepEqual([h.calls.removed, await h.left(id)], [[], [1, 1]]);
  }));

test("penghuni aktif, pesanan, yang masuk lagi, dan yang belum 3 bulan tidak disentuh", () =>
  inTest(async (t, h) => {
    const keep = [
      await h.tenant("Aktif", [["active", LONG_AGO, "null"]]),
      await h.tenant("Aktif, tanggal keluar sudah lewat", [["active", LONG_AGO, DUE]]),
      await h.tenant("Pesan", [["booked", `${TODAY} + 5`, "null"]]),
      await h.tenant("Masuk lagi", [gone, ["active", `${TODAY} - 5`, "null"]]),
      await h.tenant("Pesan lagi", [gone, ["booked", `${TODAY} + 5`, "null"]]),
      await h.tenant("Keluar dua kali, terakhir baru saja", [gone, ["ended", `${TODAY} - 60`, `${TODAY} - 5`]]),
      await h.tenant("Belum waktunya", [["ended", LONG_AGO, `(${TODAY} - interval '3 months')::date + 3`]]),
    ];
    await h.live();
    const r = await runPurge(h.io(), SECRET);
    assert.deepEqual([r.due, r.deleted, h.calls.removed], [{ tenants: 0, files: 0 }, { tenants: 0, files: 0 }, []]);
    for (const id of keep) assert.deepEqual(await h.left(id), [1, 1]);
  }));

// The rule of 0023, kept as it is: no move-out date counts from the start.
test("tanpa tanggal keluar: dihitung dari tanggal mulai, seperti di Dashboard", () =>
  inTest(async (t, h) => {
    const old = await h.tenant("Batal lama", [["cancelled", LONG_AGO, "null"]]);
    const fresh = await h.tenant("Batal baru", [["cancelled", `${TODAY} - 5`, "null"]]);
    const never = await h.tenant("Tidak pernah punya kamar", []);
    await h.live();
    assert.equal((await runPurge(h.io(), SECRET)).deleted.tenants, 1);
    assert.deepEqual([await h.left(old), await h.left(fresh), await h.left(never)], [[0, 0], [1, 1], [1, 1]]);
  }));

test("satu penghuni gagal: catatannya tetap, yang lain jalan terus, besok dicoba lagi", () =>
  inTest(async (t, h) => {
    const bad = await h.tenant("Gagal", [["ended", LONG_AGO, `${DUE} - 9`]]); // first in line
    const good = await h.tenant("Lancar", [gone]);
    await h.live();
    const io = h.io();
    const flaky = { ...io, remove: async (paths) => (paths[0].includes(bad) ? { error: { message: "storage down" } } : io.remove(paths)) };
    const r = await runPurge(flaky, SECRET);
    assert.deepEqual([r.deleted, r.failed], [{ tenants: 1, files: 1 }, 1]);
    assert.deepEqual([await h.left(bad), await h.left(good)], [[1, 1], [0, 0]]);
    assert.equal((await runPurge(io, SECRET)).deleted.tenants, 1);
    assert.deepEqual(await h.left(bad), [0, 0]);
  }));

test("penyimpanan bilang beres padahal satu foto masih ada: catatan foto itu tidak dihapus", () =>
  inTest(async (t, h) => {
    const id = await h.tenant("Separuh", [gone], { files: ["ktp_tenant", "kk"] });
    await h.live();
    const io = h.io();
    const r = await runPurge({ ...io, remove: (paths) => io.remove(paths.slice(0, 1)) }, SECRET);
    assert.deepEqual([r.deleted.files, r.failed, await h.left(id)], [1, 1, [1, 1]]);
  }));

test("berhenti setelah foto hilang, sebelum catatannya: putaran berikut membereskan", () =>
  inTest(async (t, h) => {
    const id = await h.tenant("Terputus", [gone]);
    await h.live();
    const io = h.io();
    const r = await runPurge({ ...io, rpc: (fn, a) => (fn === "doc_purge_done" ? { data: null, error: { message: "putus" } } : io.rpc(fn, a)) }, SECRET);
    assert.deepEqual([r.failed, await h.left(id)], [1, [1, 0]]);
    assert.equal((await runPurge(io, SECRET)).deleted.files, 1);
    assert.deepEqual(await h.left(id), [0, 0]);
    await runPurge(io, SECRET);
    assert.equal(await t.one("select count(*)::int from public.doc_purge_log"), 1);
  }));

test("waktu habis: berhenti rapi di antara dua penghuni", () =>
  inTest(async (t, h) => {
    await h.tenant("A", [gone]);
    await h.tenant("B", [gone]);
    await h.live();
    let clock = 0;
    const r = await runPurge(h.io(), SECRET, { budgetMs: 10, now: () => (clock += 11) });
    assert.deepEqual([r.deleted.tenants, r.stopped], [1, true]);
  }));

test("semua kos ikut, juga yang paketnya habis, dan tiap catatan masuk ke kosnya sendiri", () =>
  inTest(async (t, h) => {
    await t.be(OTHER);
    await t.one("select public.create_kos('Kos Dua', 'Pemilik Dua', true)");
    await h.tenant("Punya A", [gone]);
    await h.tenant("Punya B", [gone], { who: OTHER });
    await t.q("update public.subscriptions set trial_until = '2020-01-01', paid_until = '2020-01-01'");
    await h.live();
    assert.equal((await runPurge(h.io(), SECRET)).deleted.tenants, 2);
    for (const [who, name] of [[OWNER, "Punya A"], [OTHER, "Punya B"]]) {
      await t.be(who);
      assert.deepEqual((await t.q("select tenant_name from public.doc_purge_log")).map((r) => r.tenant_name), [name]);
    }
  }));

test("tanpa kata sandi yang benar, atau lewat aplikasi, tidak bisa apa-apa", () =>
  inTest(async (t, h) => {
    const id = await h.tenant("Lama", [gone]);
    await h.live();
    await assert.rejects(runPurge(h.io(), "salah"), /Not allowed/);
    const calls = [
      ["select public.doc_purge_count($1)", [SECRET]],
      ["select public.doc_purge_next($1, '{}')", [SECRET]],
      ["select public.doc_purge_done($1, $2, '{}')", [SECRET, id]],
    ];
    for (const who of [null, OWNER]) {
      await t.be(who);
      for (const [sql, args] of calls) await t.refused(sql, args, /permission denied/);
    }
    await h.job();
    for (const [sql, args] of calls) await t.refused(sql, ["salah", ...args.slice(1)], /Not allowed/);
    assert.deepEqual(await h.left(id), [1, 1]);
  }));
