import Link from "next/link";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Panel } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { waLink } from "@/lib/invoices";
import { nextDue, SERVICE_COLUMNS, type Service } from "@/lib/services";
import { UpkeepForm } from "./upkeep-form";

// Fasilitas: building upkeep the owner set up in Pengaturan (kuras toren,
// pest control, …), when each was last done and when it's due next.
export async function UpkeepPanel({ owner, today, rooms }: { owner: boolean; today: string; rooms: string[] }) {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const [{ data: svcRows }, { data: jobs }] = await Promise.all([
    supabase.from("services").select(SERVICE_COLUMNS).eq("kind", "upkeep").eq("active", true).order("sort").order("created_at"),
    supabase.from("service_jobs").select("service_id, done_on, amount, room:rooms(code)").is("tenancy_id", null).order("done_on", { ascending: false }).limit(200),
  ]);
  const services = (svcRows ?? []) as Service[];
  const history = (jobs ?? []) as unknown as { service_id: string; done_on: string; amount: number; room: { code: string } | null }[];

  const rows = services
    .map((s) => {
      const last = history.find((j) => j.service_id === s.id) ?? null;
      const next = nextDue(last?.done_on ?? null, s.repeat_months);
      const due = Boolean(s.repeat_months) && (!next || next <= today);
      return { s, last, next, due };
    })
    .sort((a, b) => Number(b.due) - Number(a.due));
  const dueCount = rows.filter((r) => r.due).length;

  return (
    <Panel title={t("Servis gedung", "Building upkeep")} id="servis">
      {services.length === 0 ? (
        <p className="px-4 py-4 text-sm text-stone-600 sm:px-5">
          {t("Belum ada servis. ", "No services yet. ")}
          {owner && (
            <Link href="/pengaturan?tab=tim#s-upkeep" className="font-semibold text-emerald-800 underline">
              {t("Tambah di Pengaturan", "Add them in Settings")}
            </Link>
          )}
        </p>
      ) : (
        <>
          <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-600 sm:px-5">
            {dueCount
              ? t(`${dueCount} servis sudah waktunya.`, `${dueCount} service${dueCount === 1 ? " is" : "s are"} due.`)
              : t("Tidak ada yang jatuh tempo.", "None are due.")}
          </p>
          <ul className="divide-y divide-stone-100">
            {rows.map(({ s, last, next, due }) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-stone-900">{s.name}</span>
                  <span className="block text-sm text-stone-600">
                    {last
                      ? t(`Terakhir ${formatDate(last.done_on, lang)}`, `Last ${formatDate(last.done_on, lang)}`) +
                        (last.room ? ` · ${t("kamar", "room")} ${last.room.code}` : "") +
                        (owner && last.amount > 0 ? ` · ${rupiah(last.amount)}` : "")
                      : t("Belum pernah dicatat", "Never recorded")}
                    {s.vendor_name ? ` · ${s.vendor_name}` : ""}
                  </span>
                </span>
                {s.repeat_months ? (
                  <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (due ? "bg-gold-100 text-gold-700" : "bg-stone-100 text-stone-700")}>
                    {due
                      ? next
                        ? t("Jatuh tempo", "Due")
                        : t("Belum tercatat", "Not recorded")
                      : t(`Berikutnya ${formatDate(next!, lang)}`, `Next ${formatDate(next!, lang)}`)}
                  </span>
                ) : (
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600">{t("Kalau perlu", "When needed")}</span>
                )}
                {s.vendor_phone && (
                  <a
                    href={waLink(`Halo ${s.vendor_name ?? ""}, kami mau jadwalkan ${s.name.toLowerCase()} di kos. Kapan bisa?`, s.vendor_phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-lg bg-white px-3 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
                  >
                    WhatsApp
                  </a>
                )}
              </li>
            ))}
          </ul>
          {owner && (
            <div className="border-t border-stone-100 p-4 sm:px-5">
              <UpkeepForm services={services.map((s) => ({ id: s.id, name: s.name }))} rooms={rooms} today={today} />
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
