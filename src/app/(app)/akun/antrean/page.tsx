import { AccountSky } from "@/components/fireflies";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState, Panel } from "@/components/ledger";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { PLANS } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { CloseSwitch, HoldSwitch, LetIn } from "./parts";

export const generateMetadata = () => titled("Antrean pendaftar", "Sign-up queue");

type Row = { property: string; name: string; category: string; plan: string; since: string; owner: string | null; email: string | null; units: number; staff: number; ready: boolean };
const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));

// Only for the owner of Kozin's own kos: who signed up and waits. The database
// checks that too (signup_queue, migration 0072).
export default async function QueuePage() {
  const [user, { t, lang }, supabase] = await Promise.all([getCurrentUser(), getT(), createClient()]);
  if (!user.plan?.kozin) notFound();
  const [{ data }, { data: close }] = await Promise.all([supabase.rpc("signup_queue"), supabase.rpc("close_state")]);
  const closing = close as { on: boolean; asked: number } | null;
  const queue = data as { hold: boolean; waiting: Row[] } | null;
  return (
    <div className="relative z-10 max-w-2xl space-y-6">
      <AccountSky />
      <BackLink href="/akun">{t("Akun saya", "My account")}</BackLink>
      <PageHeader pic="door" title={t("Antrean pendaftar", "Sign-up queue")} subtitle={t("Pemilik baru yang menunggu akses Kozin.", "New owners waiting for access to Kozin.")} />
      {!queue ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Antrean tidak terbaca. Muat ulang halaman.", "The queue can't be read. Reload the page.")}</p>
      ) : (
        <>
          <Panel title={t(`Menunggu (${queue.waiting.length})`, `Waiting (${queue.waiting.length})`)} id="antrean">
            {queue.waiting.length === 0 ? (
              <EmptyState small pic="person">{t("Tidak ada yang menunggu.", "Nobody is waiting.")}</EmptyState>
            ) : (
              <ul className="divide-y divide-stone-100">
                {queue.waiting.map((w) => (
                  <li key={w.property} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900">{w.name}</p>
                      <p className="break-all text-sm text-stone-600">{[w.owner, w.email].filter(Boolean).join(" · ")}</p>
                      <p className="text-sm text-stone-600">
                        {[
                          w.category === "kontrakan" ? `Kontrakan, ${w.units} ${lang === "en" ? "houses" : "rumah"}` : `Kos, ${w.units} ${lang === "en" ? "rooms" : "kamar"}`,
                          w.staff > 0 && t(`${w.staff} staf`, `${w.staff} staff`),
                          PLANS.find((p) => p.id === w.plan)?.name,
                          t(`daftar ${formatDate(day(w.since), lang)}`, `signed up ${formatDate(day(w.since), lang)}`),
                        ].filter(Boolean).join(" · ")}
                      </p>
                      {!w.ready && <p className="text-sm text-gold-700">{t("Setup belum selesai", "Setup not finished")}</p>}
                    </div>
                    <LetIn id={w.property} name={w.name} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <div className="slab rounded-2xl bg-white p-4 sm:p-5"><HoldSwitch on={queue.hold} /></div>
          {closing && <div className="slab rounded-2xl bg-white p-4 sm:p-5"><CloseSwitch on={closing.on} asked={closing.asked} /></div>}
        </>
      )}
    </div>
  );
}
