// Money is stored as whole rupiah (bigint) in the database.
const rupiahFormat = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function rupiah(amount: number | null | undefined): string {
  return amount == null ? "—" : rupiahFormat.format(amount);
}

// "Rp 2.100.000" / "2,1jt" / "2100000" typed by a person -> 2100000.
// Only digits count; anything else (Rp, dots, spaces) is ignored.
export function parseRupiah(input: FormDataEntryValue | null): number | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

export function formatDate(iso: string | null | undefined, lang: "id" | "en" = "id"): string {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "29 Dec", for tight spots where the year is obvious.
export function shortDate(iso: string, lang: "id" | "en" = "id"): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
}

// A day in the month of `month` (or `add` months later), never past its end:
// the 31st is 28 February. Like day_in_month() in the database (0084).
export function dayInMonth(month: string, day: number, add = 0): string {
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)) - 1 + add;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}
