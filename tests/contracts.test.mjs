// The digital contract (0066): who may send, read and sign.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { openDb, as, OWNER, STAFF, STRANGER } from "./db.mjs";

let db;
before(async () => { db = await openDb(); });
after(() => db.close());

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const BODY = "Perjanjian sewa kamar 9-1 antara pemilik dan Rina, mulai hari ini, dibayar per bulan.";
const D = "(now() at time zone 'Asia/Jakarta')::date";
const SEND = "select send_contract($1, $2, 'Tenang setelah jam 22.00.', $3)";
async function setup(t) {
  const room = await t.one("insert into rooms (code, floor) values ('9-1', 9) returning id");
  const who = await t.one("insert into tenants (full_name, whatsapp) values ('Rina', '6281200000000') returning id");
  await t.q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', 'uji/x.jpg', $2, now())", [who, OWNER]);
  return t.one(`select start_tenancy($1, $2, 'single', null, ${D}, 1000000, null, 0::smallint, 0, false)`, [who, room]);
}

test("kirim, baca tanpa akun, tanda tangan sekali, lalu tidak bisa diubah", () =>
  as(db, OWNER, async (t) => {
    const stay = await setup(t);
    const code = await t.one(SEND, [stay, BODY, PNG]);
    assert.match(code, /^[0-9a-f]{64}$/);
    await t.refused("select token_hash from contracts", [], /permission denied/);
    await t.be(null);
    const seen = await t.one("select contract_open($1)", [code]);
    assert.equal(seen.body, BODY);
    assert.equal(seen.signed_at, null);
    assert.equal(await t.one("select contract_open($1)", ["0".repeat(64)]), null);
    await t.refused("select * from contracts", [], /permission denied/);
    await t.refused("select contract_sign($1, 'R', $2)", [code, PNG], /nama lengkap/);
    await t.refused("select contract_sign($1, 'Rina Sari', '<svg>')", [code], /belum terbaca/);
    await t.q("select contract_sign($1, ' Rina Sari ', $2)", [code, PNG]);
    await t.refused("select contract_sign($1, 'Orang Lain', $2)", [code, PNG], /sudah ditandatangani/);
    assert.equal((await t.one("select contract_open($1)", [code])).signed_name, "Rina Sari");
    await t.be(OWNER);
    await t.refused("update contracts set body = 'x'", [], /permission denied/);
    await t.q("delete from contracts");
    assert.equal(await t.one("select count(*)::int from contracts where signed_at is not null"), 1);
    // A new one beside it, for a renewal; the signed one stays.
    await t.q(SEND, [stay, BODY, PNG]);
    assert.equal(await t.one("select count(*)::int from contracts"), 2);
    await t.be("admin");
    assert.equal(await t.one("select count(*)::int from private.notices where kind = 'contract'"), 1);
  }));

test("kirim ulang mematikan tautan lama; tautan mati setelah 14 hari atau pesanan batal", () =>
  as(db, OWNER, async (t) => {
    const stay = await setup(t);
    const first = await t.one(SEND, [stay, BODY, PNG]);
    const second = await t.one(SEND, [stay, BODY, PNG]);
    assert.equal(await t.one("select contract_open($1)", [first]), null);
    assert.ok(await t.one("select contract_open($1)", [second]));
    await t.be("admin");
    await t.q("update contracts set expires_at = now() - interval '1 minute'");
    await t.be(null);
    assert.equal(await t.one("select contract_open($1)", [second]), null);
    await t.refused("select contract_sign($1, 'Rina', $2)", [second, PNG], /tidak berlaku/);
    await t.be("admin");
    await t.q("update contracts set expires_at = now() + interval '1 day'");
    await t.q("update tenancies set status = 'ended', end_date = start_date + 1 where id = $1", [stay]);
    await t.be(null);
    assert.equal(await t.one("select contract_open($1)", [second]), null);
  }));

test("hanya pemilik dengan Pro yang bisa mengirim; staf dan orang lain tidak melihat apa pun", () =>
  as(db, OWNER, async (t) => {
    const stay = await setup(t);
    await t.q(SEND, [stay, BODY, PNG]);
    for (const who of [STAFF, STRANGER]) {
      await t.be(who);
      assert.equal(await t.one("select count(*)::int from contracts"), 0);
      await t.refused(SEND, [stay, BODY, PNG], /Tidak diizinkan/);
    }
    await t.be(null);
    await t.refused(SEND, [stay, BODY, PNG], /permission denied/);
    await t.be("admin");
    await t.q("update subscriptions set comped = false, plan = 'free'");
    await t.be(OWNER);
    await t.refused(SEND, [stay, BODY, PNG], /paket Pro/);
    assert.equal(await t.one("select count(*)::int from contracts"), 1); // still readable
  }));

test("versi bermeterai: hanya pemilik, hanya setelah ditandatangani, penghuni membukanya lewat tautan yang sama", () =>
  as(db, OWNER, async (t) => {
    const PDF = Buffer.from("%PDF-1.7 bermeterai").toString("base64");
    const code = await t.one(SEND, [await setup(t), BODY, PNG]);
    const id = await t.one("select id from contracts");
    const STAMP = "select set_contract_stamped($1, $2)";
    await t.refused(STAMP, [id, PDF], /sudah ditandatangani tidak ditemukan/);
    await t.be(null);
    await t.q("select contract_sign($1, 'Rina', $2)", [code, PNG]);
    assert.equal(await t.one("select contract_stamped($1)", [code]), null);
    await t.refused(STAMP, [id, PDF], /permission denied/);
    for (const who of [STAFF, STRANGER]) {
      await t.be(who);
      await t.refused(STAMP, [id, PDF], /Tidak diizinkan/);
    }
    await t.be(OWNER);
    await t.refused(STAMP, [id, PNG], /harus PDF/);
    await t.q(STAMP, [id, PDF]);
    await t.refused("update contracts set stamped_pdf = null", [], /permission denied/);
    await t.be(null);
    assert.equal(await t.one("select contract_stamped($1)", [code]), PDF);
    assert.equal(await t.one("select contract_stamped($1)", ["0".repeat(64)]), null);
    assert.ok((await t.one("select contract_open($1)", [code])).stamped_at);
    await t.be(OWNER);
    await t.q(STAMP, [id, null]);
    assert.deepEqual((await t.q("select stamped_at, signed_name from contracts"))[0], { stamped_at: null, signed_name: "Rina" });
  }));

test("aturan e-meterai: kontrak ikut aturan saat dikirim, bukan aturan sesudahnya", () =>
  as(db, OWNER, async (t) => {
    const first = await setup(t);
    await t.refused("update property_settings set contract_stamp = 'kadang'", [], /check constraint/);
    await t.q("update property_settings set contract_stamp = 'required'");
    const code = await t.one(SEND, [first, BODY, PNG]);
    await t.q("update property_settings set contract_stamp = 'optional'");
    assert.equal(await t.one("select needs_stamp from contracts"), true);
    await t.refused("update contracts set needs_stamp = false", [], /permission denied/);
    await t.be(null);
    assert.equal((await t.one("select contract_open($1)", [code])).needs_stamp, true);
    await t.be(OWNER);
    await t.q(SEND, [first, BODY, PNG]);
    assert.equal(await t.one("select needs_stamp from contracts"), false);
  }));

test("pengunjung tanpa akun tidak punya hak atas tabel apa pun", () =>
  as(db, OWNER, async (t) => {
    const left = await t.q("select distinct table_name || ' ' || privilege_type as r from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'");
    // Only the survey may be answered (granted per column here, whole on Supabase).
    assert.deepEqual(left.map((x) => x.r).filter((r) => r !== "waitlist_survey INSERT"), []);
    assert.equal((await t.q("select 1 from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'TRUNCATE'")).length, 0);
  }));
