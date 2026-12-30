// Dashboard shortcuts: who gets which. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { allowedShortcuts, pickShortcuts } from "../src/lib/shortcuts.ts";

test("jalan pintas awal: tugas di depan, dan tidak ada halaman yang tertutup", () => {
  assert.deepEqual(pickShortcuts(null, true), ["rent", "tenant", "tasks", "messages", "bills", "report"]);
  assert.deepEqual(pickShortcuts(null, false), ["tasks", "repairs", "token", "ac", "calendar", "chat"]);
  assert.deepEqual(pickShortcuts(null, false, false, true), ["tasks", "repairs", "token", "ac", "chat", "rooms"], "cleaner");
  assert.deepEqual(pickShortcuts(["rent", "calendar", "tenants", "ac"], false, false, true), ["ac"], "pilihan lama yang tertutup hilang");
  for (const k of ["rent", "late", "bills", "report", "messages"]) assert.ok(!allowedShortcuts(false).includes(k), k);
});
