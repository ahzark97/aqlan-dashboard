// The whole online payment, start to finish, through the built app:
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:4999 \
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npx next build
//   npm run test:bayar     (add "-- --stay" to keep it open for a look)
// Nothing here reaches the internet, Supabase or real data.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { supabase, midtrans, KEY, SECRET } from "./fakes.mjs";
import { OWNER } from "./db.mjs";

const APP = "http://localhost:4103";
const sb = await supabase(4999), mt = await midtrans(4998);
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", GATEWAY_SECRET: SECRET, MIDTRANS_SERVER_KEY: KEY, MIDTRANS_TEST_URL: "http://localhost:4998", MIDTRANS_PRODUCTION: "", CRON_SECRET: "cron-uji", SENTRY_DSN: "" };
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "4103"], { env, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; app.stdout.on("data", (d) => (log += d)); app.stderr.on("data", (d) => (log += d));
const stop = async (code) => { app.kill(); mt.close(); await sb.close(); process.exit(code); };

const code = (id) => { const b = Buffer.from(id.replace(/-/g, ""), "hex"); return Buffer.concat([b, createHmac("sha256", SECRET).update("bayar:").update(b).digest().subarray(0, 9)]).toString("base64url"); };
const page = async (c) => (await (await fetch(`${APP}/bayar/${c}`)).text()).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const hook = (body) => fetch(`${APP}/api/midtrans/notification`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const step = (s) => console.log("✔", s);

try {
  for (let i = 0; ; i++) { try { await fetch(`${APP}/robots.txt`); break; } catch { if (i > 60) throw new Error("app didn't start"); await new Promise((r) => setTimeout(r, 250)); } }
  const q = async (s, a) => (await sb.db.query(s, a)).rows;
  await sb.db.query("select set_config('request.jwt.claim.sub', $1, false)", [OWNER]);
  const [{ id: tenant }] = await q("insert into tenants (full_name, whatsapp) values ('Rina Contoh', '6281200000000') returning id");
  await q("insert into tenant_documents (tenant_id, doc_type, storage_path, verified_by, verified_at) values ($1, 'ktp_tenant', 'x', $2, now())", [tenant, OWNER]);
  await q("select start_tenancy($1, (select id from rooms where code='2-3'), 'single', null, (now() at time zone 'Asia/Jakarta')::date, 1500000, null, 0::smallint, 500000, false)", [tenant]);
  const [{ id: inv }] = await q("select id from invoices where kind = 'rent'");
  const c = code(inv), orders = () => q("select * from gateway_orders order by created_at");

  let html = await page(c);
  assert.match(html, /Sewa .*Kamar 2-3 · Rina C\./); assert.match(html, /1\.500\.000/); assert.match(html, /Mode uji coba/); assert.doesNotMatch(html, /62812|Contoh/);
  step("halaman bayar menampilkan tagihan, tanpa nama lengkap atau nomor HP");

  const flip = c.slice(0, -2) + (c.at(-2) === "A" ? "B" : "A") + c.at(-1);
  assert.match(await page(flip), /Tautan tidak berlaku/);
  step("tautan yang diubah ditolak");

  // Press the button the way a browser without JavaScript would.
  const raw = await (await fetch(`${APP}/bayar/${c}`)).text();
  const form = new FormData();
  for (const m of raw.match(/<form[\s\S]*?<\/form>/g).find((f) => /Bayar sekarang/.test(f)).matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) form.append(m[1], (m[2] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  const go = await fetch(`${APP}/bayar/${c}`, { method: "POST", body: form, redirect: "manual", headers: { origin: APP } });
  const [o] = await orders();
  assert.ok(o, `tombol bayar tidak membuat pembayaran (HTTP ${go.status})`);
  assert.equal(go.headers.get("location"), `http://localhost:4998/pay/${o.order_id}`);
  assert.equal(mt.seen[0].transaction_details.gross_amount, 1500000);
  assert.ok(!mt.seen[0].enabled_payments.includes("other_qris") && mt.seen[0].enabled_payments.includes("bca_va"));
  assert.equal(mt.seen[0].callbacks.finish, `${APP}/bayar/${c}`);
  assert.doesNotMatch(JSON.stringify(mt.seen), /Rina|62812/);
  step("tombol bayar membuka Midtrans dengan jumlah benar, tanpa data penghuni");

  mt.orders.get(o.order_id).status = null;
  const paid = mt.set(o.order_id, "settlement");
  assert.equal((await hook({ ...paid, signature_key: "0".repeat(128) })).status, 403);
  assert.equal((await hook({ ...paid, gross_amount: "1.00" })).status, 403);
  assert.equal((await fetch(`${APP}/api/midtrans/notification`, { method: "POST", body: "bukan json" })).status, 400);
  assert.equal((await orders())[0].status, "new");
  step("pesan palsu ditolak");

  // Signed, but Midtrans itself says it's still pending: must not count.
  mt.orders.get(o.order_id).status = "pending";
  assert.equal((await (await hook(paid)).json()).result, "pending");
  assert.match(await page(c), /Menunggu pembayaran Anda/);
  step("pesan lunas yang tidak cocok dengan jawaban Midtrans tidak dihitung");

  assert.deepEqual(await (await hook(mt.set(o.order_id, "settlement"))).json(), { result: "test" });
  assert.equal((await q("select count(*)::int n from payments"))[0].n, 0);
  assert.match(await page(c), /Uji coba berhasil lewat BCA VA/);
  step("mode uji coba: berhasil, tagihan asli tidak berubah");

  // Same again as a live payment (the app itself stays in test mode, so the
  // order is made live by hand and booked through the same function).
  await q("update gateway_orders set sandbox = false, status = 'new', transaction_id = null, paid_at = null");
  await q("select gateway_settle($1, $2, 'settlement', 'trx-live', 1500000, 'BCA VA', now(), false)", [SECRET, o.order_id]);
  assert.match(await page(c), /Lunas\. Terima kasih!/);
  step("pembayaran asli melunasi tagihan");

  const cron = (h) => fetch(`${APP}/api/midtrans/sync`, { headers: h });
  assert.equal((await cron({})).status, 401);
  const [{ id: dep }] = await q("select id from invoices where kind = 'deposit'");
  const lost = (await q("select gateway_start($1, $2, true) as r", [SECRET, dep]))[0].r;
  mt.orders.set(lost.order_id, { amount: 500000 }); mt.set(lost.order_id, "settlement");
  assert.deepEqual(await (await cron({ authorization: "Bearer cron-uji" })).json(), { checked: 1, results: { test: 1 } });
  step("pesan yang hilang ditemukan oleh pengecekan tiap jam");

  assert.doesNotMatch(log, /Error|failed/i, log);
  console.log("\nSemua langkah lolos.");
  if (!process.argv.includes("--stay")) await stop(0);
  // For a look at the owner's screens: something to check, and an open bill.
  await q("update gateway_orders set sandbox = false, payment_id = null, review_reason = 'Tagihan ini sudah lunas dan tidak bisa menerima pembayaran.', method_label = 'BCA VA' where order_id = $1", [lost.order_id]);
  console.log("STAY", `${APP}/bayar/${code(dep)}`, `${APP}/bayar/${c}`, dep);
  setTimeout(() => stop(0), 480_000);
} catch (e) {
  console.error("✖", e.message, "\n", log.slice(-1500));
  await stop(1);
}
