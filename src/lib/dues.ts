import type { InvoiceRow } from "@/lib/invoices";

// Which rooms have a tenant who is late, or has a bill due within a week.
// Keyed by tenancy, so a former tenant's debt never marks the new tenant.
export type RoomDue = { late: boolean; days: number; date: string };
export type RoomDues = Record<string, RoomDue>;

export function weekFrom(today: string): string {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}

type Bill = Pick<InvoiceRow, "tenancy_id" | "due_date" | "days_late">;

// Bills may come in any order; each room keeps its oldest unpaid one.
export function duesByTenancy(open: Bill[], weekEnd: string): RoomDues {
  const dues: RoomDues = {};
  for (const b of open) {
    if (b.due_date > weekEnd) continue;
    const seen = dues[b.tenancy_id];
    if (!seen || b.due_date < seen.date) {
      dues[b.tenancy_id] = { late: Number(b.days_late) > 0, days: Number(b.days_late), date: b.due_date };
    }
  }
  return dues;
}
