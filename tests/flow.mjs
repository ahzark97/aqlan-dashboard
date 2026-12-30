// An owner paying for a Kozin plan, start to finish, through the built app:
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:4999 \
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npx next build
//   npm run test:bayar     (add "-- --stay" to keep it open for a look)
// Nothing here reaches the internet, Supabase or real data.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const PREVIEW = "kode-uji-kode-uji-kode-uji-1234";
import { supabase, midtrans, KEY, SIGN_KEY, SECRET } from "./fakes.mjs";
import { OWNER } from "./db.mjs";

const APP = "http://localhost:4103", PAGE = `${APP}/langganan`;
const sb = await supabase(4999), mt = await midtrans(4998);
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", GATEWAY_SECRET: SECRET, SIGNUP_OPEN: "0", SIGNUP_PREVIEW_CODE: PREVIEW, MIDTRANS_SERVER_KEY: KEY, MIDTRANS_SIGNATURE_KEY: SIGN_KEY, MIDTRANS_CLIENT_KEY: "SB-klien-palsu", MIDTRANS_TEST_URL: "http://localhost:4998", MIDTRANS_PRODUCTION: "", CRON_SECRET: "cron-uji", SENTRY_DSN: "" };
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "4103"], { env, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; app.stdout.on("data", (d) => (log += d)); app.stderr.on("data", (d) => (log += d));
const stop = async (code) => { app.kill(); mt.close(); await sb.close(); process.exit(code); };

// A made-up session the stand-in Supabase accepts as the owner.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: OWNER, exp, role: "authenticated", aud: "authenticated" })}.ownerownerow`;
const cookie = "sb-localhost-auth-token=base64-" + b64({ access_token: token, refresh_token: "x", expires_at: exp, expires_in: 3600, token_type: "bearer", user: { id: OWNER } });

const raw = async () => (await fetch(PAGE, { headers: { cookie } })).text();
const page = async () => (await raw()).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
// Presses a plan's button the way a browser without JavaScript would.
const press = async (label, extra = {}) => {
  const html = (await raw()).match(/<form[\s\S]*?<\/form>/g).find((f) => f.includes(label));
  assert.ok(html, `tombol "${label}" tidak ada`);
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) form.append(m[1], (m[2] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  const res = await fetch(PAGE, { method: "POST", body: form, redirect: "manual", headers: { origin: APP, cookie } });
  // Read to the end: the page may still be asking Midtrans while it streams.
  return { status: res.status, headers: res.headers, body: await res.text() };
};
const hook = (body) => fetch(`${APP}/api/midtrans/notification`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const PAY = 'name="plan"'; // the one pay form; picking a card only changes its hidden plan
const step = (s) => console.log("✔", s);

try {
  for (let i = 0; ; i++) { try { await fetch(`${APP}/robots.txt`); break; } catch { if (i > 60) throw new Error("app didn't start"); await new Promise((r) => setTimeout(r, 250)); } }
  const q = async (s, a) => (await sb.db.query(s, a)).rows;
  const orders = () => q("select * from subscription_orders order by created_at");
  await q("update subscriptions set plan = 'free', comped = false");

  // What Midtrans checks on the public site, without logging in.
  const pub = async (p) => { const r = await fetch(APP + p, { redirect: "manual" }); assert.equal(r.status, 200, p); return (await r.text()).replace(/<!--.*?-->/g, ""); };
  const home = await pub("/");
  for (const w of [/Rp79\.000/, /Rp119\.000/, /Rupiah \(IDR\)/, /info@kozin\.id/, /\+62 895-2480-7894/, /Ahza Rafie Khalis/, /Kemayoran, Jakarta Pusat/, /href="\/ketentuan#pengaduan"/, /href="\/ketentuan"/, /href="\/pengembalian-dana"/, /href="\/kebijakan-editorial"/, /sampai 8 properti/]) assert.match(home, w);
  assert.match(home, /Bagaimana cara membayar Kozin/);
  assert.match(home, /segera tayang/); // no video yet
  assert.doesNotMatch(home, /<blockquote/); // no testimonials yet: never a made-up one
  assert.doesNotMatch(home, /pembayaran online lewat Kozin/); // tenants pay their kos owner, never Kozin
  assert.match(await pub("/ketentuan"), /Rupiah \(IDR\)[\s\S]*id="pengaduan"[\s\S]*0853-1111-1010[\s\S]*Kontak/);
  for (const p of ["/", "/ketentuan", "/privasi", "/pengembalian-dana", "/kebijakan-editorial"]) assert.doesNotMatch(await pub(p), /Jl\. (?!Contoh)|\bRT ?\d|\bRW ?\d/, p); // no home address
  assert.match(await pub("/"), /mailto:info@kozin\.id/);
  assert.doesNotMatch(await pub("/"), /kozin\.app/);
  // Sign-up is closed, except in the browser that opened the private link.
  const closed = async (cookie) => { const r = await fetch(APP + "/daftar", { headers: { cookie } }); return /Pendaftaran segera dibuka/.test(await r.text()); };
  const enter = (code) => fetch(`${APP}/daftar/coba/${code}`, { redirect: "manual" });
  assert.ok(await closed(""));
  assert.equal((await enter("kode-salah-kode-salah-kode")).headers.get("set-cookie"), null);
  assert.ok(await closed("kozin-coba=kode-salah-kode-salah-kode"));
  const door = await enter(PREVIEW);
  assert.equal(door.headers.get("location"), "/daftar");
  assert.match(door.headers.get("set-cookie"), /HttpOnly/i);
  assert.equal(await closed(door.headers.get("set-cookie").split(";")[0]), false);
  assert.match(await pub("/"), /Gabung daftar tunggu/); // the landing page stays closed
  assert.match(await pub("/pengembalian-dana"), /dalam 7 hari sejak membayar/);
  step("tanpa login: harga Rupiah, kontak, ketentuan, dan pengembalian dana tampil");

  assert.equal((await fetch(PAGE, { redirect: "manual" })).headers.get("location"), "/login");
  step("halaman langganan butuh login");

  const html = await page();
  for (const w of [/Paket sekarang Free/, /Rp 79\.000/, /Juragan .*Segera hadir/, /Mode uji coba/]) assert.match(html, w);
  // Pro is picked at first; Juragan can't be picked.
  const radio = Object.fromEntries((await raw()).match(/<input type="radio"[^>]*>/g).map((r) => [r.match(/value="(\w+)"/)[1], r]));
  assert.deepEqual(Object.keys(radio), ["pro", "juragan"]);
  assert.match(radio.pro, /checked/);
  assert.doesNotMatch(radio.pro, /disabled/);
  assert.match(radio.juragan, /disabled/);
  step("paket dan harga tampil; Juragan belum bisa dibeli");

  await press(PAY, { plan: "juragan" });
  await press(PAY, { plan: "basic" });
  assert.equal((await orders()).length, 0);
  step("paket yang belum dibuka ditolak walau formulirnya diubah");

  const go = await press("Bayar Pro", { amount: "1" });
  const [o] = await orders();
  assert.ok(o, `tombol tidak membuat pembayaran (HTTP ${go.status})`);
  assert.equal(go.status, 200); // stays on kozin.id; the window opens with this token
  assert.equal(go.headers.get("location"), null);
  const after = go.body;
  assert.match(after, new RegExp(`tok-${o.order_id}`));
  assert.match(after, /SB-klien-palsu/);
  assert.ok(!after.includes(KEY) && !after.includes(SIGN_KEY) && !after.includes(SECRET), "kunci rahasia bocor ke browser");
  assert.equal(mt.seen[0].transaction_details.gross_amount, 79000);
  assert.deepEqual(mt.seen[0].enabled_payments, ["other_qris", "gopay"]);
  assert.equal(mt.seen[0].item_details[0].name, "Kozin Pro, 1 bulan");
  assert.equal(mt.seen[0].callbacks.finish, PAGE);
  assert.doesNotMatch(JSON.stringify(mt.seen), /owner|example\.test|Aqlan/i);
  step("Pro membuka jendela Midtrans di halaman yang sama, harga benar, tanpa data pemilik");

  await press(PAY, { plan: "pro", months: "12" });
  const pro = (await orders()).at(-1);
  assert.equal(mt.seen[1].transaction_details.gross_amount, 590000);
  assert.ok(mt.seen[1].enabled_payments.includes("bca_va") && !mt.seen[1].enabled_payments.includes("other_qris"));
  assert.equal(mt.orders.get(o.order_id).status, "expire");
  step("ganti ke Pro setahun: pembayaran sebulan ditutup");

  const paid = mt.set(pro.order_id, "settlement");
  const wrongKey = createHash("sha512").update(paid.order_id + paid.status_code + paid.gross_amount + KEY).digest("hex");
  assert.equal((await hook({ ...paid, signature_key: wrongKey })).status, 403);
  assert.equal((await hook({ ...paid, signature_key: "0".repeat(128) })).status, 403);
  assert.equal((await hook({ ...paid, gross_amount: "1.00" })).status, 403);
  assert.equal((await fetch(`${APP}/api/midtrans/notification`, { method: "POST", body: "bukan json" })).status, 400);
  assert.equal((await orders()).at(-1).status, "new");
  step("pesan palsu ditolak");

  mt.orders.get(pro.order_id).status = "pending"; // signed, but Midtrans itself disagrees
  assert.equal((await (await hook(paid)).json()).result, "pending");
  assert.match(await page(), /Menunggu pembayaran Pro/);
  step("pesan lunas yang tidak cocok dengan jawaban Midtrans tidak dihitung");

  assert.deepEqual(await (await hook(mt.set(pro.order_id, "settlement"))).json(), { result: "test" });
  assert.equal((await q("select plan from subscriptions"))[0].plan, "free");
  assert.match(await page(), /Riwayat pembayaran Pro, 1 tahun .*Uji coba/);
  step("mode uji coba: berhasil, paket tidak berubah");

  // The app stays in test mode, so a live payment is booked by hand through
  // the same function the webhook uses.
  await q("update subscription_orders set sandbox = false, status = 'new', transaction_id = null where order_id = $1", [pro.order_id]);
  await q("select subscription_settle($1, $2, 'settlement', 'trx-live', 590000, 'BCA VA', now(), false)", [SECRET, pro.order_id]);
  assert.match(await page(), /Paket sekarang Pro Aktif sampai/);
  step("pembayaran asli mengaktifkan Pro");

  const cron = (h) => fetch(`${APP}/api/midtrans/sync`, { headers: h });
  assert.equal((await cron({})).status, 401);
  assert.match(await page(), /Perpanjang Pro/);
  await press(PAY, { plan: "pro" });
  mt.set((await orders()).at(-1).order_id, "settlement"); // paid, but no message
  assert.deepEqual(await (await cron({ authorization: "Bearer cron-uji" })).json(), { checked: 1, results: { test: 1 } });
  step("pesan yang hilang ditemukan oleh pengecekan tiap jam");

  assert.doesNotMatch(log, /Error|failed/i, log);
  console.log("\nSemua langkah lolos.");
  if (!process.argv.includes("--stay")) await stop(0);
  console.log("STAY", PAGE, "\nCOOKIE", cookie);
  setTimeout(() => stop(0), 480_000);
} catch (e) {
  console.error("✖", e.message.slice(0, 900), "\n", log.slice(-1500));
  await stop(1);
}
