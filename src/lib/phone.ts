// Indonesian WhatsApp numbers are stored as 62xxxxxxxxxx (digits only),
// which is the format wa.me links need. Accepts 0812…, +62 812…, 812…, 62812….
export function normalizeWhatsapp(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return /^62[0-9]{8,13}$/.test(digits) ? digits : null;
}

// 6281234567890 -> 0812-3456-7890 (for display)
export function formatWhatsapp(stored: string): string {
  const local = stored.startsWith("62") ? "0" + stored.slice(2) : stored;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}
