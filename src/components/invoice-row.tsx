import { pageT } from "@/lib/i18n";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { rupiah, shortDate } from "@/lib/format";
import { invoiceKind, invoiceTitle, reminderText, waLink, type Bank, type InvoiceRow } from "@/lib/invoices";
import { type Lang } from "@/lib/i18n-shared";
import { SendFile } from "@/components/send-file";
import { RoomBadge, WhatsAppIcon, buttonQuiet, buttonSoft } from "@/components/ledger";

// One unpaid bill on Pembayaran: who, how much, for what and by when, then
// the things you do with it. Red only when it is late. view: look only, no
// buttons (staff allowed to see the money).
export function InvoiceRowItem({ inv, bank, booked = false, lang = "id", view = false }: { inv: InvoiceRow; bank: Bank; booked?: boolean; lang?: Lang; view?: boolean }) {
  const t = pageT(lang);
  const late = inv.days_late > 0;
  // Rent says which month; a deposit needs no more than its name.
  const what =
    inv.kind === "rent" && inv.period_start && inv.period_end
      ? `${invoiceKind(inv, lang)} ${shortDate(inv.period_start, lang)} – ${shortDate(inv.period_end, lang)}`
      : inv.kind === "deposit"
        ? invoiceKind(inv, lang)
        : invoiceTitle(inv, lang);
  return (
    <li className="px-4 py-3.5 sm:px-5 lg:flex lg:items-center lg:gap-3 xl:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <RoomBadge code={inv.room_code} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-x-4">
            <Link href={`/pembayaran/${inv.id}`} className="truncate font-medium text-stone-900 underline decoration-stone-300 underline-offset-4">
              {inv.tenant_name}
            </Link>
            <span className="shrink-0 font-display text-lg font-medium tabular-nums text-stone-900 lg:hidden">{rupiah(inv.remaining)}</span>
          </div>
          <p className="text-sm text-stone-600">
            {what},{" "}
            <span className={late ? "whitespace-nowrap font-medium text-red-700" : ""}>
              {late
                ? t(`telat ${inv.days_late} hari`, `${inv.days_late} day${inv.days_late === 1 ? "" : "s"} late`)
                : t(`jatuh tempo ${shortDate(inv.due_date, lang)}`, `due ${shortDate(inv.due_date, lang)}`)}
            </span>
          </p>
          {booked && <p className="text-xs font-medium text-gold-700">{t("Sudah pesan, belum masuk", "Booked, not moved in yet")}</p>}
          {inv.discount_amount > 0 && inv.base_amount && (
            <p className="text-xs text-emerald-800">
              {inv.discount_label ?? t("Potongan", "Discount")} −{rupiah(inv.discount_amount)} {t("dari", "off")} {rupiah(inv.base_amount)}
            </p>
          )}
          {inv.fees_amount > 0 && <p className="text-xs text-cat-water-ink">+ {inv.fees_label ?? t("biaya bulanan", "monthly fees")}</p>}
          {inv.paid_amount > 0 && (
            <p className="text-xs font-medium text-gold-700">
              {t("Sudah dibayar", "Paid")} {rupiah(inv.paid_amount)} {t("dari", "of")} {rupiah(inv.amount)}
            </p>
          )}
        </div>
      </div>
      {!view && <div className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:items-start sm:pl-14 lg:mt-0 lg:shrink-0 lg:gap-1.5 lg:pl-0">
        <Link href={`/pembayaran/${inv.id}`} className={buttonSoft + " col-span-2 lg:gap-1.5 lg:px-3"}>
          <CircleCheck className="h-4 w-4" aria-hidden="true" />
          {t("Tandai lunas", "Mark paid")}
        </Link>
        <a href={waLink(reminderText(inv, bank), inv.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonQuiet + " lg:gap-1.5 lg:px-3"}>
          <WhatsAppIcon />
          {t("Ingatkan", "Remind")}
        </a>
        <SendFile
          href={`/pembayaran/${inv.id}/pdf`}
          label={t("Tagihan PDF", "Bill PDF")}
          text={reminderText(inv, bank)}
          chat={waLink(reminderText(inv, bank), inv.whatsapp)}
          className={buttonQuiet + " lg:gap-1.5 lg:px-3"}
        />
      </div>}
      {/* On a computer the amounts line up at the right edge, after the buttons. */}
      <span className="hidden w-30 shrink-0 whitespace-nowrap text-right font-display text-base font-medium tabular-nums text-stone-900 lg:block">{rupiah(inv.remaining)}</span>
    </li>
  );
}
