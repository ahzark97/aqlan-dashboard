// How a tenant paid (payments.method, migration 0049). "deposit" is set only
// at move-out, so it is not offered in the form.
export type PayMethod = "transfer" | "cash" | "qris" | "ewallet" | "deposit";
export const FORM_METHODS = ["transfer", "cash", "qris", "ewallet"] as const;
export const EWALLETS = ["GoPay", "DANA", "OVO", "ShopeePay", "LinkAja"];

type T = (id: string, en: string) => string;
export function methodName(method: string, label: string | null | undefined, t: T): string {
  const base =
    method === "cash" ? t("Tunai", "Cash")
    : method === "deposit" ? t("Potong deposit", "From deposit")
    : method === "qris" ? "QRIS"
    : method === "ewallet" ? "E-wallet"
    : "Transfer";
  return label ? `${base} (${label})` : base;
}
