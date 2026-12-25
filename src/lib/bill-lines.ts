// What a bill is made of, for the PDF. Plain rules only, tested in
// tests/papers.test.mjs.
export type Line = { label: string; amount: number };
type Parts = { amount: number; base_amount: number | null; discount_amount: number; discount_label: string | null; fees_amount: number; fees_label: string | null };

// The parts are shown only when they add up to the bill exactly; otherwise
// one line with the total, never a wrong sum.
export function billLines(title: string, inv: Parts): Line[] {
  const lines: Line[] = [{ label: title, amount: inv.discount_amount > 0 && inv.base_amount ? inv.base_amount : inv.amount - inv.fees_amount }];
  if (inv.discount_amount > 0) lines.push({ label: inv.discount_label ?? "Potongan", amount: -inv.discount_amount });
  if (inv.fees_amount > 0) {
    // "Air Rp50.000, Parkir motor Rp50.000"
    const parts = (inv.fees_label ?? "").split(/,\s+/).map((p) => p.match(/^(.+?)\s+Rp\s?([\d.]+)$/));
    const fees = parts.every(Boolean) ? parts.map((m) => ({ label: m![1], amount: Number(m![2].replace(/\./g, "")) })) : [];
    lines.push(...(fees.reduce((s, f) => s + f.amount, 0) === inv.fees_amount ? fees : [{ label: "Biaya bulanan", amount: inv.fees_amount }]));
  }
  return lines.reduce((s, l) => s + l.amount, 0) === inv.amount ? lines : [{ label: title, amount: inv.amount }];
}
