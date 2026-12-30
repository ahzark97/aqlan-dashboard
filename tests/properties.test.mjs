// Which property a request is for. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { chosen, readPage } from "../src/lib/properties.ts";

const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002";
test("tab yang terbuka menang atas pilihan terakhir di browser", () => {
  assert.equal(chosen(`${A}:0`, B), A);
  assert.equal(chosen(null, B), B);
  assert.equal(chosen(null, undefined), null);
  for (const bad of ["", "x", `${A}x:1`, "' or 1=1", `${A.toUpperCase()}:1`]) { assert.equal(chosen(bad, undefined), null, bad); assert.equal(chosen(undefined, bad), null, bad); }
  assert.deepEqual(readPage(`${A}:1`), { id: A, house: true });
  assert.deepEqual(readPage(A), { id: A, house: false });
});
