// Is this month's building bill unusual? Compared with the middle one of the
// last six, so a single odd month doesn't change what is usual. Plain rules
// only, tested in tests/bill-watch.test.mjs.
//
// Power and water follow the number of tenants. So those are also compared per
// room lived in: a kos that fills up from 5 to 10 rooms gets "goes with it",
// not a warning.
export type PastBill = { month: string; amount: number; rooms: number };
export type Watch = {
  kind: "high" | "fair"; // fair: higher, but because more rooms are lived in
  percent: number;
  usual: number;
  was: number; // rooms lived in: usually, and now
  now: number;
  bars: number[]; // the last ones and this one, oldest first
};

export const ALERT_CHOICES = [0, 15, 25, 50] as const; // percent; 0 = off
export const ALERT_USUAL = 25;
const FOLLOWS_TENANTS = new Set(["listrik_gedung", "air_pam"]);

const middle = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// every: months between two bills. A yearly one is compared with last year's.
export function watchBill(bill: { amount: number | null; category: string; every: number; rooms: number }, past: PastBill[], limit: number): Watch | null {
  if (!limit || !bill.amount) return null;
  const last = past.filter((p) => p.amount > 0).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  if (last.length < (bill.every >= 6 ? 1 : 3)) return null;
  const usual = middle(last.map((p) => p.amount));
  const over = (now: number, before: number) => Math.round((now / before - 1) * 100);
  const percent = over(bill.amount, usual);
  if (percent < limit) return null;
  const was = Math.round(middle(last.map((p) => p.rooms)));
  const perRoom = over(bill.amount / Math.max(1, bill.rooms), middle(last.map((p) => p.amount / Math.max(1, p.rooms))));
  const fair = FOLLOWS_TENANTS.has(bill.category) && bill.rooms > was && perRoom < limit;
  return { kind: fair ? "fair" : "high", percent, usual: Math.round(usual), was, now: bill.rooms, bars: [...last.map((p) => p.amount), bill.amount] };
}
