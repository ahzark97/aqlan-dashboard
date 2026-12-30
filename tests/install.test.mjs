// Kozin on a phone's home screen. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { IPHONES, LAUNCH_SCRIPT } from "../src/lib/launch.ts";

test("bisa dipasang di HP: keterangannya di <head>, terbuka tanpa login, ikonnya ada", () => {
  const layout = fs.readFileSync("src/app/layout.tsx", "utf8"), head = layout.slice(layout.indexOf("<head>"), layout.indexOf("</head>"));
  assert.match(head, /rel="manifest" href="\/manifest\.webmanifest"/, "di <body> browser mengabaikannya");
  assert.match(fs.readFileSync("src/proxy.ts", "utf8"), /manifest\.webmanifest/);
  for (const [w, h, d] of IPHONES) assert.ok(fs.existsSync(`public/app/launch-${w * d}x${h * d}.png`), `${w}x${h}`);
  for (const [, src] of (head + fs.readFileSync("src/app/manifest.ts", "utf8")).matchAll(/"(\/app\/[a-z0-9-]+\.png)"/g)) assert.ok(fs.existsSync(`public${src}`), src);
});

// The loading screen, with a made-up page: what is open, what is on it, and when.
function launch({ standalone = true, before = false, main }) {
  const html = { dataset: {} }, store = before ? { "kozin-open": "1" } : {};
  let now = 0, tick = null, late = [];
  const run = new Function("document", "matchMedia", "navigator", "sessionStorage", "Date", "setInterval", "clearInterval", "setTimeout", LAUNCH_SCRIPT);
  run({ documentElement: html, querySelector: () => main(now) }, () => ({ matches: standalone }), {}, { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    { now: () => now }, (f) => { tick = f; return 1; }, () => { tick = null; }, (f, ms) => late.push([now + ms, f]));
  const seen = [];
  for (; now <= 9000; now += 80) { tick?.(); late = late.filter(([at, f]) => at > now || (f(), false)); seen.push([now, html.dataset.launch]); }
  return seen.filter(([, v]) => v === "on").length ? seen.findLast(([, v]) => v === "on")[0] : null;
}
const page = (text, busy) => ({ textContent: text, querySelector: () => (busy ? {} : null) });
test("layar pembuka: hanya di aplikasi yang dipasang, sampai isinya ada, paling lama 8 detik", () => {
  assert.equal(launch({ standalone: false, main: () => page("Dashboard") }), null, "di tab browser tidak pernah");
  assert.equal(launch({ before: true, main: () => page("Dashboard") }), null, "sekali saja per buka");
  const quick = launch({ main: () => page("Masuk") }); assert.ok(quick >= 400 && quick < 700, quick);
  const slow = launch({ main: (t) => page("Dashboard", t < 2500) }); assert.ok(slow >= 2300 && slow < 2700, slow);
  for (const main of [() => null, () => page("  "), () => page("x", true)]) { const max = launch({ main }); assert.ok(max > 7800 && max < 8200, max); }
});
