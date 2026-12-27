// Every email in Kozin's own style (owner's rule, 27 Dec 2026). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { TEMPLATES } from "../scripts/email-templates.mjs";
import { esc, kozinMail, list } from "../src/lib/email-look.ts";

const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(`${dir}/${f}`).isDirectory() ? files(`${dir}/${f}`) : [`${dir}/${f}`]));

test("setiap email memakai bingkai Kozin", () => {
  for (const f of files("src").filter((f) => /\.tsx?$/.test(f) && !f.endsWith("email-look.ts"))) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /<!doctype html>/i, `${f} menulis HTML email sendiri; pakai kozinMail`);
    if (/\bhtml:/.test(s) && /subject/.test(s) && !f.endsWith("alerts.ts")) assert.match(s, /kozinMail\(/, f);
  }
  assert.match(readFileSync("src/lib/alerts.ts", "utf8"), /const html = kozinMail\(/);
});

test("template Supabase sama dengan pembuatnya, dengan tautan sekali pakai", () => {
  for (const [name, html] of Object.entries(TEMPLATES)) {
    assert.equal(readFileSync(`supabase/templates/${name}.html`, "utf8").replace(/\r\n/g, "\n"), html, `jalankan node scripts/email-templates.mjs`);
    assert.match(html, /token_hash=\{\{ \.TokenHash \}\}&type=(email|recovery)/);
  }
});

test("isian orang lain tidak menjadi HTML", () => {
  assert.equal(esc("<img src=x onerror=1>"), "&#60;img src=x onerror=1&#62;");
  assert.match(kozinMail({ title: esc("<b>"), body: list("A", [["1", "2"]]), foot: "" }), /Kelola kos jadi cozy[\s\S]*&#60;b&#62;/);
});
