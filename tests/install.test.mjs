// Kozin on a phone's home screen. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("bisa dipasang di HP: keterangannya di <head>, terbuka tanpa login, ikonnya ada", () => {
  const layout = fs.readFileSync("src/app/layout.tsx", "utf8"), head = layout.slice(layout.indexOf("<head>"), layout.indexOf("</head>"));
  assert.match(head, /rel="manifest" href="\/manifest\.webmanifest"/, "di <body> browser mengabaikannya");
  assert.match(fs.readFileSync("src/proxy.ts", "utf8"), /manifest\.webmanifest/);
  for (const [, src] of (head + fs.readFileSync("src/app/manifest.ts", "utf8")).matchAll(/"(\/app\/[a-z0-9-]+\.png)"/g)) assert.ok(fs.existsSync(`public${src}`), src);
});
