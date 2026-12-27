// The past tenants list: who stayed, when, and how they paid.
import test from "node:test";
import assert from "node:assert/strict";
import { howPaid, pastStays } from "../src/lib/past-tenants.ts";

const stay = (o) => ({ id: "a", previous_tenancy_id: null, status: "ended", start_date: "2026-01-05", end_date: "2026-04-05", deposit_amount: 500000, deposit_returned_amount: 500000, deposit_deduction_note: null, room: { code: "1-1" }, tenant: { id: "t", full_name: "Rina", whatsapp: "62812" }, ...o });

test("pindah kamar jadi satu baris; yang masih tinggal dan pesanan batal tidak ikut", () => {
  const list = pastStays([
    stay({ id: "b", previous_tenancy_id: "a", start_date: "2026-04-05", end_date: "2026-08-05", room: { code: "2-3" } }),
    stay({ deposit_returned_amount: null }),
    stay({ id: "c", status: "active", end_date: null }),
    stay({ id: "d", status: "cancelled" }),
    stay({ id: "e", start_date: "2026-01-01", end_date: "2026-02-01" }),
    stay({ id: "f", previous_tenancy_id: "e", status: "active", start_date: "2026-02-01", end_date: null }),
  ]);
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].rooms, list[0].from, list[0].to, list[0].ids], [["1-1", "2-3"], "2026-01-05", "2026-08-05", ["a", "b"]]);
});

test("tepat waktu dihitung dari hari lunasnya; saldo awal hanya masuk total", () => {
  const bill = (id, due, o = {}) => ({ id, tenancy_id: "a", kind: "rent", due_date: due, status: "paid", remaining: 0, ...o });
  const pay = (invoice_id, amount, paid_on, o = {}) => ({ invoice_id, amount, paid_on, method: "transfer", method_label: null, reference: null, ...o });
  const r = howPaid(
    [bill("1", "2026-01-05"), bill("2", "2026-02-05"), bill("3", "2026-03-05"), bill("4", "2026-04-05", { status: "partial", remaining: 300 }), bill("5", "2026-01-05", { kind: "deposit" }), bill("6", "2026-05-05", { status: "void", remaining: 1000 })],
    [pay("1", 1000, "2026-01-05", { reference: "Saldo awal: lunas sebelum aplikasi dipakai" }), pay("2", 1000, "2026-02-04"), pay("3", 400, "2026-03-05"), pay("3", 600, "2026-03-09", { method: "cash" }), pay("4", 700, "2026-04-05"), pay("5", 500, "2026-01-05")],
  );
  assert.deepEqual({ ...r, methods: r.methods.map((m) => [m.method, m.times]) }, { total: 3700, unpaid: 300, onTime: 1, late: 1, worst: 4, before: true, methods: [["transfer", 4], ["cash", 1]] });
});
