import type { T } from "@/lib/i18n-shared";

// One rent period in words. Shared by server and client.
export const RENT_MONTHS = [1, 3, 6, 12, 24] as const; // the quick choices; any length up to 36 works
export const isRentMonths = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= 36;
export const termText = (m: number, t: T) =>
  m % 12 === 0 ? t(`${m / 12} tahun`, `${m / 12} year${m === 12 ? "" : "s"}`) : t(`${m} bulan`, `${m} month${m === 1 ? "" : "s"}`);
export const perTerm = (m: number, t: T) => (m === 12 ? t("per tahun", "per year") : m === 1 ? t("per bulan", "per month") : t(`per ${termText(m, t)}`, `per ${termText(m, t)}`));

// Paying ahead covers at most five years (0073).
export const AHEAD_MAX = 60;

// Months after an ISO date, clamped to the month's last day (like Postgres).
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
// The first day of the first period that starts on or after `today`.
export function nextPeriod(anchor: string, months: number, today: string): string {
  let n = 0;
  while (addMonths(anchor, n) < today) n += months;
  return addMonths(anchor, n);
}
// The most a rent may be: a year for a house is more than a month in a kos.
export const RENT_MAX = (house: boolean) => (house ? 1_000_000_000 : 50_000_000);
