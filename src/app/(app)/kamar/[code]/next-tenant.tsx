import Link from "next/link";
import { buttonQuiet } from "@/components/ledger";
import { formatDate } from "@/lib/format";
import { formatWhatsapp } from "@/lib/phone";
import { getT } from "@/lib/i18n";
import { ContractCard } from "./contract-card";
import { CancelBooking } from "./tenancy-panel-actions";

// Under the tenant who lives here: who has booked the room next, or the
// button to book it once the planned move-out is known.
// from: the first day a next tenant could move in; null = no plan yet.
export async function NextTenant({ code, isOwner, from, next }: { code: string; isOwner: boolean; from: string | null; next: { id: string; name: string; whatsapp: string; start: string } | null }) {
  const { t, lang } = await getT();
  if (!next && !(isOwner && from)) return null;
  return (
    <section id="next-tenant" aria-labelledby="next-title" className="slab scroll-mt-6 rounded-2xl bg-white p-5 sm:p-6">
      <h2 id="next-title" className="text-lg">{t("Penghuni berikutnya", "Next tenant")}</h2>
      {next ? (
        <>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-stone-900">{next.name}</p>
              <p className="text-sm text-stone-600">
                {t(`Masuk ${formatDate(next.start, lang)}. Check-in muncul setelah penghuni sekarang dicatat keluar.`, `Moves in ${formatDate(next.start, lang)}. Check-in appears once the current tenant's move-out is recorded.`)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/kamar/${code}/ubah-penghuni?sewa=${next.id}`} className={buttonQuiet}>{t("Ubah data", "Edit details")}</Link>
              {isOwner && <Link href="/pembayaran#upcoming" className={buttonQuiet}>{t("Tagihan", "Bills")}</Link>}
              <a href={`https://wa.me/${next.whatsapp}`} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>WhatsApp {formatWhatsapp(next.whatsapp)}</a>
            </div>
          </div>
          <ContractCard code={code} tenancyId={next.id} name={next.name} whatsapp={next.whatsapp} />
          {isOwner && (
            <div className="mt-4">
              <CancelBooking code={code} tenancyId={next.id} tenantName={next.name} />
            </div>
          )}
        </>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-600">{t(`Kamar bisa dipesan untuk masuk mulai ${formatDate(from, lang)}.`, `The room can be booked to move in from ${formatDate(from, lang)}.`)}</p>
          <Link href={`/kamar/${code}/penghuni-baru`} className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold">
            {t("Pesan kamar ini", "Book this room")}
          </Link>
        </div>
      )}
    </section>
  );
}
