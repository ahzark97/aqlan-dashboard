// "satu juta lima ratus ribu rupiah": the amount in words, as an Indonesian
// kwitansi shows it. Whole rupiah only.
const ONES = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

function words(n: number): string {
  if (n < 12) return ONES[n];
  if (n < 20) return `${ONES[n - 10]} belas`;
  if (n < 100) return `${ONES[Math.floor(n / 10)]} puluh ${words(n % 10)}`;
  if (n < 200) return `seratus ${words(n - 100)}`;
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} ratus ${words(n % 100)}`;
  if (n < 2000) return `seribu ${words(n - 1000)}`;
  for (const [size, name] of [[1e12, "triliun"], [1e9, "miliar"], [1e6, "juta"], [1e3, "ribu"]] as const)
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`;
  return "";
}

export function terbilang(amount: number): string {
  const n = Math.round(Math.abs(amount));
  return `${n === 0 ? "nol" : words(n).replace(/\s+/g, " ").trim()} rupiah`;
}
