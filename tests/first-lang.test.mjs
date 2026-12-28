import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { createJiti } = createRequire(import.meta.url)("jiti");
const { firstLang, countryOf } = await createJiti(import.meta.url).import("../src/lib/i18n-shared.ts");
const CHROME = "Mozilla/5.0 (Linux; Android 16) Chrome/149";

test("bahasa awal: Inggris hanya untuk orang di luar negeri tanpa bahasa Indonesia", () => {
  assert.equal(firstLang("en-US,en;q=0.9", "ID", CHROME), "id"); // English phone in Indonesia
  assert.equal(firstLang("en-US,en;q=0.9,id;q=0.8", "SG", CHROME), "id"); // Indonesian abroad
  assert.equal(firstLang("en-US,en;q=0.9", "SG", CHROME), "en");
  assert.equal(firstLang("ja", "JP", CHROME), "en");
  assert.equal(firstLang("en-US", null, CHROME), "id"); // country unknown
  assert.equal(firstLang(null, "US", "Mozilla/5.0 (compatible; Googlebot/2.1)"), "id");
  assert.equal(firstLang("en-US", "US", "WhatsApp/2.26"), "id");
});

test("negara dari Netlify", () => {
  assert.equal(countryOf(btoa(JSON.stringify({ city: "x", country: { code: "SG", name: "Singapore" } })), null), "SG");
  assert.equal(countryOf("bukan base64 %%", null), null);
  assert.equal(countryOf(null, "ID"), "ID");
});
