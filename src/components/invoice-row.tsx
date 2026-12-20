import Link from "next/link";
import { formatDate, rupiah } from "@/lib/format";
import { invoiceTitle, reminderText, waLink, type Bank, type InvoiceRow } from "@/lib/invoices";
import { RoomBadge, StatusText, WhatsAppIcon, buttonPrimary, buttonQuiet } from "@/components/ledger";

// One open rent/deposit bill: room tile, who and what, amount on the right,
// then the two things you do with it.
export function InvoiceRowItem({ inv, bank, actions = "both" }: { inv: InvoiceRow; bank: Bank; actions?: "both" | "remind" | "none" }) {
  const remind = actions === "both" || (actions === "remind" && inv.status_label === "Terlambat");
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <RoomBadge code={inv.room_code} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Link href={`/pembayaran/${inv.id}`} className="truncate font-semibold text-stone-900 hover:underline">
              {inv.tenant_name}
            </Link>
            <span className="font-display text-lg font-extrabold tabular-nums text-stone-900">{rupiah(inv.remaining)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm text-stone-600">
              {invoiceTitle(inv)}, jatuh tempo {formatDate(inv.due_date)}
            </p>
            <StatusText label={inv.status_label} daysLate={inv.days_late} />
          </div>
          {inv.paid_amount > 0 && <p className="text-xs text-stone-500">Sudah dibayar {rupiah(inv.paid_amount)} dari {rupiah(inv.amount)}</p>}
        </div>
      </div>
      {actions !== "none" && (
        <div className="mt-3 flex flex-wrap gap-2 pl-14">
          {actions === "both" && (
            <Link href={`/pembayaran/${inv.id}`} className={buttonPrimary}>
              Tandai lunas
            </Link>
          )}
          {remind && (
            <a href={waLink(reminderText(inv, bank), inv.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>
              <WhatsAppIcon />
              Ingatkan
            </a>
          )}
        </div>
      )}
    </li>
  );
}
