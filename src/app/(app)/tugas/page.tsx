import Link from "next/link";
import { QrCode } from "lucide-react";
import { AutoTaskRow } from "@/components/auto-task-row";
import { EmptyState, Panel } from "@/components/ledger";
import { NeedsPlanPage } from "@/components/needs-plan";
import { PageHeader } from "@/components/page-header";
import { TabBar } from "@/components/tab-bar";
import { getCurrentUser } from "@/lib/auth";
import { autoTasks } from "@/lib/auto-tasks";
import { getT, titled } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { readJobPeople, type Job, type TaskRow } from "@/lib/tasks";
import { AddTask, ReportsSwitch, TaskItem } from "./parts";

export const generateMetadata = () => titled("Tugas", "Tasks");

type Raw = {
  id: string; source: "own" | "report"; kind: TaskRow["kind"]; title: string; note: string | null; due_on: string | null; repeat: TaskRow["repeat"]; status: TaskRow["status"];
  created_at: string; done_at: string | null; done_note: string | null; done_by: string | null; room: { id: string; code: string } | null;
};
const COLUMNS = "id, source, kind, title, note, due_on, repeat, status, created_at, done_at, done_note, done_by, room:rooms(id, code)";

export default async function TasksPage({ searchParams }: PageProps<"/tugas">) {
  const [{ t }, user, supabase, { tab: raw, tambah }] = await Promise.all([getT(), getCurrentUser(), createClient(), searchParams]);
  if (!planHas(user.plan, "pro")) return <NeedsPlanPage page="tasks" />;
  const tab = raw === "nanti" || raw === "selesai" ? raw : "sekarang";
  const owner = user.profile?.role === "owner", runs = user.profile?.manages === true;
  const month = new Date(new Date().getTime() - 30 * 86_400_000).toISOString();
  const all = supabase.from("tasks").select(COLUMNS);
  const [{ data, error }, auto, { data: rooms }, { data: people }, { data: settings }, { data: withPhoto }, { data: withDone }, { data: given }, { data: jobRows, error: noJobs }, { data: kinds }] = await Promise.all([
    tab === "selesai" ? all.eq("status", "done").gte("done_at", month).order("done_at", { ascending: false }).limit(100) : all.neq("status", "done").order("due_on", { nullsFirst: true }).order("created_at"),
    tab === "sekarang" ? autoTasks() : [],
    supabase.from("rooms").select("id, code").order("code"),
    supabase.rpc("team_names"),
    owner ? supabase.from("property_settings").select("reports_on").maybeSingle() : { data: null },
    // Only whether there is a photo; the pictures load when looked at.
    supabase.from("tasks").select("id").not("photo", "is", null),
    supabase.from("tasks").select("id").not("done_photo", "is", null),
    // Apart from the rest: the list still works on a database before 0094.
    supabase.from("tasks").select("id, for_id").not("for_id", "is", null),
    // And before 0096: no kinds of work.
    supabase.rpc("job_people"),
    supabase.from("tasks").select("id, job").not("job", "is", null),
  ]);
  const ready = !error; // false until 0070 is in the database: only what Kozin finds itself
  const today = todayJakarta();
  const everyone = (people ?? []) as { id: string; name: string; active: boolean }[], team = everyone.filter((p) => p.active);
  const names = new Map(everyone.map((p) => [p.id, p.name])), forWhom = new Map((given ?? []).map((x) => [x.id as string, x.for_id as string]));
  const jobs = readJobPeople(jobRows), jobOf = new Map((kinds ?? []).map((x) => [x.id as string, x.job as Job]));
  const has = new Set((withPhoto ?? []).map((x) => x.id as string)), hasDone = new Set((withDone ?? []).map((x) => x.id as string));
  const tasks = ((data ?? []) as unknown as Raw[]).map((x): TaskRow & { roomId: string | null } => ({
    id: x.id, source: x.source, kind: x.kind, title: x.title, note: x.note, room: x.room?.code ?? null, roomId: x.room?.id ?? null, due: x.due_on, repeat: x.repeat, status: x.status,
    createdAt: x.created_at, doneAt: x.done_at, doneBy: x.done_by ? (names.get(x.done_by) ?? null) : null, doneNote: x.done_note, job: jobOf.get(x.id) ?? null, forId: forWhom.get(x.id) ?? null, photo: has.has(x.id), donePhoto: hasDone.has(x.id),
  }));
  const now = tasks.filter((x) => !x.due || x.due <= today || x.status === "doing");
  const shown = tab === "sekarang" ? now : tab === "nanti" ? tasks.filter((x) => !now.includes(x)) : tasks;
  // Staff start with their own tasks and everyone's; a colleague's are folded away.
  const others = runs ? [] : shown.filter((x) => x.forId && x.forId !== user.id), mine = runs ? shown : shown.filter((x) => !others.includes(x));
  const item = (x: (typeof tasks)[number]) => <TaskItem key={x.id + x.status} task={x} owner={runs} rooms={list} today={today} team={team} me={user.id} kinds={!noJobs && team.length > 1} />;
  // What Kozin finds itself goes by the kind of work.
  const doer = (j: Job) => jobs?.[j] ?? null;
  const autoMine = runs ? (auto ?? []) : (auto ?? []).filter((x) => !doer(x.job) || doer(x.job) === user.id), autoOthers = (auto ?? []).filter((x) => !autoMine.includes(x));
  const forText = (j: Job) => (doer(j) ? (doer(j) === user.id ? t("Untuk Anda", "For you") : t(`Untuk ${names.get(doer(j)!) ?? "staf"}`, `For ${names.get(doer(j)!) ?? "staff"}`)) : null);
  const list = (rooms ?? []) as { id: string; code: string }[];

  return (
    <div className="space-y-6">
      <PageHeader pic="calendar" title={t("Tugas", "Tasks")} subtitle={t("Yang perlu dikerjakan di gedung, untuk pemilik dan staf. Tanpa nominal uang.", "What needs doing in the building, for owner and staff. No amounts shown.")} />
      <TabBar
        label={t("Bagian tugas", "Task parts")}
        tabs={[
          { href: "/tugas", label: t("Sekarang", "Now"), short: t("Sekarang", "Now"), on: tab === "sekarang" },
          { href: "/tugas?tab=nanti", label: t("Nanti", "Later"), short: t("Nanti", "Later"), on: tab === "nanti" },
          { href: "/tugas?tab=selesai", label: t("Selesai", "Done"), short: t("Selesai", "Done"), on: tab === "selesai" },
        ]}
      />
      {ready && tab !== "selesai" && <AddTask start={Boolean(tambah)} rooms={list} today={today} team={runs ? team : []} me={user.id} kinds={!noJobs && team.length > 1} jobs={jobs} names={Object.fromEntries(team.map((p) => [p.id, p.name]))} />}

      {(ready || tab !== "sekarang") && (
        <Panel title={tab === "selesai" ? t("Selesai 30 hari terakhir", "Done in the last 30 days") : tab === "nanti" ? t("Dijadwalkan", "Scheduled") : t("Tugas dan laporan", "Tasks and reports")} id="tasks">
          {mine.length === 0 ? (
            <EmptyState small pic="shield">
              {tab === "selesai" ? t("Belum ada yang selesai bulan ini.", "Nothing done this month yet.") : tab === "nanti" ? t("Belum ada tugas untuk nanti.", "Nothing planned for later.") : t("Tidak ada tugas yang menunggu.", "No tasks waiting.")}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {mine.map(item)}
            </ul>
          )}
          {others.length > 0 && (
            <details className="border-t border-stone-100">
              <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-emerald-800 hover:bg-stone-50 sm:px-5">{t(`Untuk orang lain (${others.length})`, `For someone else (${others.length})`)}</summary>
              <ul className="divide-y divide-stone-100 border-t border-stone-100">{others.map(item)}</ul>
            </details>
          )}
        </Panel>
      )}

      {tab === "sekarang" && (
        <Panel title={t("Ditemukan Kozin", "Found by Kozin")} id="auto">
          {!auto ? (
            <p role="alert" className="px-4 py-4 text-sm text-red-700 sm:px-5">{t("Daftar ini tidak terbaca. Muat ulang halaman.", "This list can't be read. Reload the page.")}</p>
          ) : auto.length === 0 ? (
            <EmptyState small pic="repairs">{t("Tidak ada barang rusak, servis AC, atau kamar yang perlu dicek.", "No repairs, AC services or rooms to check.")}</EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-stone-100">{autoMine.map((x) => <AutoTaskRow key={x.key} task={x} who={forText(x.job)} />)}</ul>
              {autoOthers.length > 0 && (
                <details className="border-t border-stone-100">
                  <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-emerald-800 hover:bg-stone-50 sm:px-5">{t(`Untuk orang lain (${autoOthers.length})`, `For someone else (${autoOthers.length})`)}</summary>
                  <ul className="divide-y divide-stone-100 border-t border-stone-100">{autoOthers.map((x) => <AutoTaskRow key={x.key} task={x} who={forText(x.job)} />)}</ul>
                </details>
              )}
            </>
          )}
        </Panel>
      )}

      {ready && owner && settings && tab === "sekarang" && (
        <Panel title={t("Laporan dari penghuni", "Reports from tenants")} id="laporan">
          <div className="space-y-3 p-4 sm:p-5">
            <ReportsSwitch on={settings.reports_on === true} />
            {settings.reports_on && (
              <Link href="/tugas/qr" className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {t("Lihat dan cetak QR kamar", "See and print the room QR codes")}
              </Link>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
