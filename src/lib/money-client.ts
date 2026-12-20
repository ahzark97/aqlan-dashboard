// Browser-safe money helpers (src/lib/format.ts may be used on both sides too,
// but these keep client components free of server-only imports).
export function parseRupiahClient(input: FormDataEntryValue | null): number | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

export function rupiahText(value: number): string {
  return "Rp" + value.toLocaleString("id-ID");
}
