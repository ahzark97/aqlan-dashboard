import Link from "next/link";
import { EmptyState, Panel } from "@/components/ledger";
import { Friends } from "@/components/friends";
import { AutoTaskRow } from "@/components/auto-task-row";
import { autoTasks } from "@/lib/auto-tasks";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";

// The top of the staff Dashboard: what there is to do, never money.
export async function StaffTasks() {
  const [{ t }, user, supabase] = await Promise.all([getT(), getCurrentUser(), createClient()]);
  if (!planHas(user.plan, "pro")) return null;
  const [auto, { count }] = await Promise.all([
    autoTasks(),
    // Written tasks and tenant reports that are due (null until 0070).
    supabase.from("tasks").select("id", { count: "exact", head: true }).neq("status", "done").or(`due_on.is.null,due_on.lte.${todayJakarta()}`),
  ]);
  if (!auto) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
        {t("Daftar tugas tidak terbaca. Muat ulang halaman.", "The to-do list can't be read. Reload the page.")}
      </p>
    );
  }
  return (
    <Panel title={t("Yang perlu dikerjakan", "To do")} id="tugas" action={<Link href="/tugas" className="key key-plain key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">{t("Semua tugas", "All tasks")}</Link>}>
      {count ? (
        <Link href="/tugas" className="block border-b border-stone-100 px-4 py-3.5 text-sm font-semibold text-emerald-800 hover:bg-stone-50 sm:px-5">
          {t(`${count} tugas dan laporan menunggu`, `${count} task${count === 1 ? "" : "s"} and reports waiting`)}
        </Link>
      ) : null}
      {auto.length === 0 && !count ? (
        <>
        <Friends of="tasks" />
        <EmptyState small pic="shield">{t("Semua beres. Tidak ada barang rusak, servis AC, atau kamar yang perlu dicek.", "All done. No repairs, AC services or rooms to check.")}</EmptyState>
        </>
      ) : (
        <ul className="divide-y divide-stone-100">{auto.map((x) => <AutoTaskRow key={x.key} task={x} />)}</ul>
      )}
    </Panel>
  );
}
