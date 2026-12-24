import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { formatDate, rupiah } from "@/lib/format";
import { invoiceTitle, reminderText, waLink, type Bank, type InvoiceRow } from "@/lib/invoices";
import { makeT, type Lang } from "@/lib/i18n-shared";
import { RoomBadge, StatusText, WhatsAppIcon, buttonQuiet, buttonSoft } from "@/components/ledger";

// One open rent/deposit bill: room tile, who and what, amount on the right,
// then the two things you do with it.
export function InvoiceRowItem({
  inv,
  bank,
  actions = "both",
  lang = "id",
}: {
  inv: InvoiceRow;
  bank: Bank;
  actions?: "both" | "remind" | "none";
  lang?: Lang;
}) {
  const t = makeT(lang);
  const remind = actions === "both" || (actions === "remind" && inv.status_label === "Terlambat");
  return (
    <li className="px-4 py-4 sm:px-5 lg:flex lg:items-center lg:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <RoomBadge code={inv.room_code} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Link href={`/pembayaran/${inv.id}`} className="truncate font-medium text-stone-900 hover:underline">
              {inv.tenant_name}
            </Link>
            <span className="font-display text-lg font-medium tabular-nums text-stone-900">{rupiah(inv.remaining)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm text-stone-600">
              {invoiceTitle(inv, lang)}, {t("jatuh tempo", "due")} {formatDate(inv.due_date, lang)}
            </p>
            <StatusText label={inv.status_label} daysLate={inv.days_late} lang={lang} />
          </div>
          {inv.discount_amount > 0 && inv.base_amount && (
            <p className="text-xs text-emerald-800">
              {inv.discount_label ?? t("Potongan", "Discount")} −{rupiah(inv.discount_amount)} {t("dari", "off")} {rupiah(inv.base_amount)}
            </p>
          )}
          {inv.fees_amount > 0 && (
            <p className="text-xs text-cat-water-ink">+ {inv.fees_label ?? t("biaya bulanan", "monthly fees")}</p>
          )}
          {inv.paid_amount > 0 && <p className="text-xs text-stone-500">
              {t("Sudah dibayar", "Paid")} {rupiah(inv.paid_amount)} {t("dari", "of")} {rupiah(inv.amount)}
            </p>}
        </div>
      </div>
      {actions !== "none" && (
        <div className="mt-3 flex flex-wrap gap-2 sm:pl-14 lg:mt-0 lg:shrink-0 lg:pl-0">
          {actions === "both" && (
            <Link href={`/pembayaran/${inv.id}`} className={buttonSoft}>
              <CircleCheck className="h-4 w-4" aria-hidden="true" />
              {t("Tandai lunas", "Mark paid")}
            </Link>
          )}
          {remind && (
            <a href={waLink(reminderText(inv, bank), inv.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>
              <WhatsAppIcon />
              {t("Ingatkan", "Remind")}
            </a>
          )}
        </div>
      )}
    </li>
  );
}
