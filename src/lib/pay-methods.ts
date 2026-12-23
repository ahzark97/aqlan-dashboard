// How a tenant paid (payments.method, migration 0049). "deposit" is set only
// at move-out and "gateway" by an online payment (0058), so neither is
// offered in the form.
export type PayMethod = "transfer" | "cash" | "qris" | "ewallet" | "deposit" | "gateway";
export const FORM_METHODS = ["transfer", "cash", "qris", "ewallet"] as const;
export const EWALLETS = ["GoPay", "DANA", "OVO", "ShopeePay", "LinkAja"];

type T = (id: string, en: string) => string;
export function methodName(method: string, label: string | null | undefined, t: T): string {
  const base =
    method === "cash" ? t("Tunai", "Cash")
    : method === "deposit" ? t("Potong deposit", "From deposit")
    : method === "qris" ? "QRIS"
    : method === "ewallet" ? "E-wallet"
    : method === "gateway" ? t("Online otomatis", "Online, automatic")
    : "Transfer";
  return label ? `${base} (${label})` : base;
}
