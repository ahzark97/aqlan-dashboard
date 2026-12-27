// Past tenants: one entry per stay in the kos, with room moves joined up.
// Pure, so it can be tested without a database.

export type StayRow = {
  id: string;
  previous_tenancy_id: string | null;
  status: "booked" | "active" | "ended" | "cancelled";
  start_date: string;
  end_date: string | null;
  deposit_amount: number;
  deposit_returned_amount: number | null;
  deposit_deduction_note: string | null;
  room: { code: string } | null;
  tenant: { id: string; full_name: string; whatsapp: string } | null;
};

export type PastStay = {
  id: string;
  ids: string[]; // every tenancy in the chain, for its bills
  name: string;
  whatsapp: string;
  rooms: string[]; // first to last
  from: string;
  to: string;
  deposit: { paid: number; returned: number; note: string | null } | null;
};

export function pastStays(rows: StayRow[]): PastStay[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const moved = new Set(rows.filter((r) => r.status !== "cancelled").map((r) => r.previous_tenancy_id));
  return rows
    .filter((r) => r.status === "ended" && r.end_date && r.tenant && !moved.has(r.id))
    .map((last) => {
      const chain = [last];
      for (let p = last.previous_tenancy_id; p && byId.has(p) && chain.length < 50; p = chain[0].previous_tenancy_id) chain.unshift(byId.get(p)!);
      return {
        id: last.id,
        ids: chain.map((c) => c.id),
        name: last.tenant!.full_name,
        whatsapp: last.tenant!.whatsapp,
        rooms: chain.map((c) => c.room?.code ?? "?"),
        from: chain[0].start_date,
        to: last.end_date!,
        deposit: last.deposit_returned_amount === null ? null : { paid: Number(last.deposit_amount), returned: Number(last.deposit_returned_amount), note: last.deposit_deduction_note },
      };
    })
    .sort((a, b) => b.to.localeCompare(a.to) || a.name.localeCompare(b.name));
}

export type BillRow = { id: string; tenancy_id: string; kind: string; due_date: string; status: string; remaining: number };
export type PaidRow = { invoice_id: string; amount: number; paid_on: string; method: string; method_label: string | null; reference: string | null };

export type HowPaid = {
  total: number; // everything received except the deposit
  unpaid: number;
  onTime: number;
  late: number;
  worst: number; // most days late
  methods: { method: string; label: string | null; times: number }[]; // most used first
  before: boolean; // some months were paid before the app was used
};

// Rent paid on time or late: judged on the day a bill was fully paid. Months
// from before the app (an opening balance) have no real date, so they only
// count in the total.
export function howPaid(bills: BillRow[], payments: PaidRow[]): HowPaid {
  const out: HowPaid = { total: 0, unpaid: 0, onTime: 0, late: 0, worst: 0, methods: [], before: false };
  const methods = new Map<string, HowPaid["methods"][number]>();
  for (const b of bills) {
    if (b.status === "void") continue;
    const paid = payments.filter((p) => p.invoice_id === b.id);
    if (b.kind !== "deposit") out.total += paid.reduce((s, p) => s + Number(p.amount), 0);
    if (b.status !== "paid") out.unpaid += Number(b.remaining);
    const real = paid.filter((p) => !p.reference?.startsWith("Saldo awal"));
    if (real.length < paid.length) out.before = true;
    for (const p of real) {
      const key = `${p.method}|${p.method_label ?? ""}`;
      const m = methods.get(key) ?? { method: p.method, label: p.method_label, times: 0 };
      m.times += 1;
      methods.set(key, m);
    }
    if (b.kind !== "rent" || b.status !== "paid" || !real.length) continue;
    const last = real.map((p) => p.paid_on).sort().at(-1)!;
    const days = Math.round((Date.parse(last) - Date.parse(b.due_date)) / 86_400_000);
    if (days > 0) {
      out.late += 1;
      out.worst = Math.max(out.worst, days);
    } else out.onTime += 1;
  }
  out.methods = [...methods.values()].sort((a, b) => b.times - a.times);
  return out;
}
