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

// Puts the dots in while an amount is typed: 150000 reads 150.000 at once.
// The cursor stays behind the same digit, also when changing one in the middle.
export function dotted(el: HTMLInputElement) {
  const digits = el.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15);
  const text = digits.replace(/\B(?=(\d{3})+$)/g, ".");
  if (text === el.value) return;
  let after = el.value.slice(el.selectionStart ?? el.value.length).replace(/\D/g, "").length;
  el.value = text;
  let at = text.length;
  while (at > 0 && after > 0) if (/\d/.test(text[--at])) after -= 1;
  el.setSelectionRange(at, at);
}
