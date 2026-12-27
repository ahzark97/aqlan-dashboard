// Stand-ins for a full test without internet, real money or real data:
// Supabase (the real migrations, in memory) and Midtrans. Used by flow.mjs.
import http from "node:http";
import { createHash } from "node:crypto";
import { openDb, OWNER, STRANGER } from "./db.mjs";

export const KEY = "SB-kunci-palsu";
export const SIGN_KEY = "kunci-tanda-tangan-palsu"; // Midtrans' separate Signature Secret Key
export const SECRET = "rahasia-uji";
const read = async (req) => { let b = ""; for await (const c of req) b += c; return b ? JSON.parse(b) : {}; };
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "content-type": type }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };

export async function supabase(port) {
  const db = await openDb();
  await db.query("insert into private.app_secrets values ('gateway', encode(sha256(convert_to($1, 'UTF8')), 'hex'))", [SECRET]);
  const asUser = (id, fn) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id ?? ""]);
    await tx.exec(`set local role ${id ? "authenticated" : "anon"}`);
    return fn(tx);
  });
  const signups = [], files = new Map();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    // The made-up sessions in flow.mjs end in these signatures.
    const auth = req.headers.authorization ?? "";
    const user = auth.endsWith(".ownerownerow") ? OWNER : auth.endsWith(".newnewnewnew") ? STRANGER : null;
    try {
      if (url.pathname === "/auth/v1/user") return user ? send(res, 200, { id: user, aud: "authenticated", role: "authenticated", email: user === OWNER ? "owner@example.test" : "x@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" }) : send(res, 401, {});
      // Signing in here never works: an unconfirmed address, or a wrong password.
      if (url.pathname === "/auth/v1/token") { const b = await read(req); return b.email === "baru@example.test" ? send(res, 400, { code: "email_not_confirmed", error_code: "email_not_confirmed", msg: "Email not confirmed" }) : send(res, 400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" }); }
      if (url.pathname === "/auth/v1/resend") { signups.push({ ...(await read(req)), redirect: url.searchParams.get("redirect_to") }); return send(res, 200, {}); }
      if (url.pathname === "/auth/v1/signup") { signups.push({ ...(await read(req)), redirect: url.searchParams.get("redirect_to") }); return send(res, 200, { id: STRANGER, aud: "authenticated", email: "x@example.test", identities: [], app_metadata: {}, user_metadata: {}, created_at: "2026-01-01", confirmation_sent_at: "2026-01-01" }); }
      if (url.pathname.startsWith("/storage/")) { const c = []; for await (const x of req) c.push(x); req.raw = Buffer.concat(c); }
      if (url.pathname.startsWith("/storage/v1/object/list/")) { const dir = `${url.pathname.split("/").pop()}/${JSON.parse(String(req.raw)).prefix}/`; return send(res, 200, user === OWNER ? [...files.keys()].filter((k) => k.startsWith(dir)).map((k) => ({ name: k.slice(dir.length), id: k })) : []); }
      // Private files, in memory. Only the owner may touch them here.
      const obj = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/|sign\/)?(kos-logo|payment-proofs)(?:\/(.+))?$/);
      if (obj) {
        const key = `${obj[1]}/${decodeURIComponent(obj[2] ?? "")}`;
        if (user !== OWNER) return send(res, 400, { statusCode: "403", message: "denied" });
        if (url.pathname.includes("/sign/")) return send(res, 200, []);
        if (req.method === "DELETE") { for (const p of JSON.parse(String(req.raw)).prefixes) files.delete(`${obj[1]}/${p}`); return send(res, 200, []); }
        if (["POST", "PUT"].includes(req.method)) { files.set(key, req.raw); return send(res, 200, { Id: "x", Key: key }); }
        if (!files.has(key)) return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
        res.writeHead(200, { "content-type": "image/png" });
        return res.end(req.method === "HEAD" ? undefined : files.get(key));
      }
      if (url.pathname === "/auth/v1/settings") return send(res, 200, { external: { google: true } });
      const fn = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
      if (fn) {
        const args = req.method === "POST" ? await read(req) : {};
        const names = Object.keys(args);
        const rows = await asUser(user, (tx) => tx.query(`select * from public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`, names.map((n) => args[n])));
        const set = /open_orders|late_fee_status|purge/.test(fn);
        const vals = rows.rows.map((r) => ("r" in r ? r.r : r));
        return send(res, 200, JSON.stringify(set ? vals : vals[0] ?? null));
      }
      const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
      if (table) {
        const where = [], vals = [];
        for (const [k, v] of url.searchParams) {
          if (["select", "order", "limit", "columns"].includes(k) || k.includes(".")) continue;
          if (v === "is.null") where.push(`${k} is null`);
          else if (v === "not.is.null") where.push(`${k} is not null`);
          else if (v.startsWith("eq.")) where.push(`${k}::text = $${vals.push(v.slice(3))}`);
          else if (v.startsWith("in.(")) where.push(`${k}::text = any($${vals.push(v.slice(4, -1).split(",").map((x) => x.replace(/"/g, "")))})`);
        }
        const sort = url.searchParams.get("order")?.split(",").map((o) => o.replace(/\.(asc|desc).*/, " $1")).join(", ");
        // Plain column lists are kept, so column permissions count here too.
        const list = url.searchParams.get("select") ?? "*";
        // What hangs on a room, e.g. rooms?select=id,tenancies(id).
        const onRoom = table === "rooms" ? list.replace(/(\w+)\(id\)/g, "(select coalesce(json_agg(json_build_object('id', x.id)), '[]') from public.$1 x where x.room_id = rooms.id) as $1") : list;
        const cols = /^[\w,]+$/.test(list) || onRoom !== list ? onRoom : "*";
        const w = where.length ? " where " + where.join(" and ") : "";
        let rows;
        if (req.method === "PATCH") {
          const b = await read(req), ks = Object.keys(b);
          await asUser(user, (tx) => tx.query(`update public.${table} set ${ks.map((k) => `${k} = $${vals.push(b[k])}`).join(", ")}${w}`, vals));
          return send(res, 204, "");
        }
        rows = (await asUser(user, (tx) => tx.query(`select ${cols} from public.${table}${w}${sort ? ` order by ${sort}` : ""}`, vals))).rows;
        const iso = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && /^\{.*\}$/.test(v) ? v.slice(1, -1).split(",").filter(Boolean) : v instanceof Date && /(_on|_date|_start|_end|_month|starts_on|_until)$/.test(k) ? v.toISOString().slice(0, 10) : v]));
        rows = rows.map(iso);
        if ((req.headers.accept ?? "").includes("pgrst.object")) return rows.length ? send(res, 200, rows[0]) : send(res, 406, { code: "PGRST116", details: "0 rows", message: "none" });
        return send(res, 200, rows);
      }
      send(res, 404, { message: "?" });
    } catch (e) {
      send(res, 400, { code: e.code, message: e.message });
    }
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return { db, signups, files, close: () => { server.close(); server.closeAllConnections(); return db.close(); } };
}

// Midtrans' payment window, faked: a box over the page with a close button.
const SNAP = `window.snap = { pay(token, on) {
  const d = document.createElement("div");
  d.id = "snap-palsu"; d.dataset.token = token; d.dataset.key = document.querySelector("script[data-client-key]")?.dataset.clientKey;
  d.style = "position:fixed;inset:0;z-index:99;display:grid;place-content:center;background:#0009;color:#fff";
  d.innerHTML = "<p>Jendela Midtrans palsu</p><button>Tutup</button>";
  d.querySelector("button").onclick = () => { d.remove(); on.onClose(); };
  document.body.append(d);
} };`;

export async function midtrans(port) {
  const orders = new Map();
  const seen = [];
  const auth = "Basic " + Buffer.from(KEY + ":").toString("base64");
  const now = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace("T", " ");
  const server = http.createServer(async (req, res) => {
    const id = req.url.match(/^\/v2\/([^/]+)/)?.[1];
    if (req.url === "/snap/snap.js") return send(res, 200, SNAP, "text/javascript");
    if (req.headers.authorization !== auth) return send(res, 401, { status_code: "401" });
    if (req.url === "/snap/v1/transactions") {
      const b = await read(req);
      seen.push(b);
      orders.set(b.transaction_details.order_id, { amount: b.transaction_details.gross_amount, status: null });
      return send(res, 201, { token: "tok-" + b.transaction_details.order_id, redirect_url: `http://localhost:${port}/snap/v4/redirection/tok-${b.transaction_details.order_id}` });
    }
    const o = orders.get(id);
    if (req.url.endsWith("/expire")) { if (o) o.status = "expire"; return send(res, 200, { status_code: o ? "407" : "404" }); }
    if (!o?.status) return send(res, 200, { status_code: "404", status_message: "Transaction doesn't exist." });
    send(res, 200, answer(id, o));
  });
  const answer = (id, o) => ({ status_code: "200", order_id: id, transaction_id: o.trx, transaction_status: o.status, fraud_status: "accept", currency: "IDR", gross_amount: `${o.paid ?? o.amount}.00`, payment_type: "bank_transfer", va_numbers: [{ bank: "bca", va_number: "123" }], ...(o.status === "settlement" ? { settlement_time: now() } : {}) });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return {
    orders, seen,
    // The tenant pays; returns the signed message Midtrans would send.
    set(id, status, paid) {
      const o = Object.assign(orders.get(id), { status, paid, trx: `trx-${id}` });
      const a = answer(id, o);
      return { ...a, signature_key: createHash("sha512").update(a.order_id + a.status_code + a.gross_amount + SIGN_KEY).digest("hex") };
    },
    close: () => { server.close(); server.closeAllConnections(); },
  };
}
