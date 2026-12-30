"use client";

import { Select } from "@/components/select";
import { useActionState, useOptimistic, useState, useTransition } from "react";
import { Camera, Check, ClipboardList, MessageSquareWarning, Pencil, Play, Plus, RotateCcw } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { DateInput, Field, FormError, inputClass } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { shortDate } from "@/lib/format";
import { shrinkImage } from "@/lib/shrink-image";
import { keepOnError } from "@/lib/submit";
import { JOBS, REPEATS, jobText, kindText, repeatText, type Job, type JobPeople, type TaskRow } from "@/lib/tasks";
import { guessJob } from "@/lib/task-jobs";
import { deleteTask, giveTask, saveTask, setReports, setTask, type TaskState } from "./actions";

type Room = { id: string; code: string };
type Person = { id: string; name: string };
type Task = TaskRow & { roomId: string | null };
const small = "key key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold ";

// team: who a task can be given to; empty for staff, who add tasks for everyone.
// kinds: there is a team, so the kind of work matters; jobs: who does which.
// start: open straight away, from the Dashboard shortcut.
export function AddTask({ start = false, rooms, today, team, me, kinds, jobs, names }: { start?: boolean; rooms: Room[]; today: string; team: Person[]; me: string; kinds: boolean; jobs: JobPeople | null; names: Record<string, string> }) {
  const t = useT();
  const [open, setOpen] = useState(start);
  const [round, setRound] = useState(0);
  const [ok, setOk] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {!open && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => { setOpen(true); setOk(null); }} className="key key-teal key-small inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("Tambah tugas", "Add a task")}
          </button>
          {ok && <p role="status" className="text-sm text-emerald-800">{ok}</p>}
        </div>
      )}
      {open && <TaskForm key={round} id={null} rooms={rooms} today={today} team={team} me={me} kinds={kinds} jobs={jobs} names={names} onDone={(text) => { setOpen(false); setRound(round + 1); setOk(text); }} />}
    </div>
  );
}

// Everyone, or one person. Only worth showing with someone else on the team.
// Plain <option>s, not a component: <Select> reads its children.
const people = (team: Person[], me: string, t: ReturnType<typeof useT>, of = false) => [
  <option key="" value="">{t("Semua", "Everyone")}</option>,
  ...team.map((p) => <option key={p.id} value={p.id}>{of ? (p.id === me ? t("Untuk saya", "For me") : t(`Untuk ${p.name}`, `For ${p.name}`)) : p.id === me ? t("Saya", "Me") : p.name}</option>),
];

function TaskForm({ id, task, rooms, today, team = [], me = "", kinds = false, jobs = null, names = {}, onDone }: { id: string | null; task?: Task; rooms: Room[]; today: string; team?: Person[]; me?: string; kinds?: boolean; jobs?: JobPeople | null; names?: Record<string, string>; onDone: (text: string | null) => void }) {
  const t = useT();
  const [due, setDue] = useState(task?.due ?? "");
  // Guessed from the title until chosen by hand; the person follows the kind.
  const [title, setTitle] = useState(task?.title ?? "");
  const [picked, setPicked] = useState<Job | "" | null>(task ? (task.job ?? "") : null);
  const [person, setPerson] = useState<string | null>(null);
  const job = picked ?? guessJob(title) ?? "";
  const doer = job ? (jobs?.[job] ?? "") : "";
  const who = person ?? doer;
  const [state, action, pending] = useActionState(async (prev: TaskState, form: FormData) => {
    const r = await saveTask(id, prev, form);
    if (!r.error) onDone(r.ok ?? null);
    return r;
  }, { error: null } as TaskState);
  const p = id ?? "new";
  return (
    <form onSubmit={keepOnError(action)} className="slab space-y-3 rounded-2xl bg-white p-4 sm:p-5">
      <Field label={t("Tugas", "Task")} htmlFor={`${p}-title`}>
        <input id={`${p}-title`} name="title" required minLength={2} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("mis. Ganti lampu lorong", "e.g. Replace the hallway lamp")} className={inputClass} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("Kamar (opsional)", "Room (optional)")} htmlFor={`${p}-room`}>
          <Select id={`${p}-room`} name="room" defaultValue={task?.roomId ?? ""} className={inputClass}>
            <option value="">{t("Seluruh gedung", "Whole building")}</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
          </Select>
        </Field>
        <Field label={t("Tanggal (opsional)", "Date (optional)")} htmlFor={`${p}-due`}>
          <div onChange={(e) => setDue((e.target as HTMLInputElement).value)}><DateInput id={`${p}-due`} name="due_on" min={task ? undefined : today} defaultValue={task?.due ?? undefined} /></div>
        </Field>
        <Field label={t("Diulang", "Repeats")} htmlFor={`${p}-repeat`}>
          <Select id={`${p}-repeat`} name="repeat" disabled={!due} defaultValue={task?.repeat ?? ""} className={inputClass}>
            <option value="">{due ? t("Tidak", "No") : t("Isi tanggal dulu", "Pick a date first")}</option>
            {REPEATS.map((r) => <option key={r} value={r}>{repeatText(r, t)}</option>)}
          </Select>
        </Field>
      </div>
      {(kinds || team.length > 1) && (
        <div className="grid grid-cols-2 gap-3 *:min-w-0">
          {kinds && (
            <Field label={t("Jenis", "Kind")} htmlFor={`${p}-job`}>
              <Select id={`${p}-job`} name="job" value={job} onChange={(e) => setPicked(e.target.value as Job | "")} className={inputClass}>
                <option value="">{t("Umum", "General")}</option>
                {JOBS.map((j) => <option key={j} value={j}>{jobText(j, t)}</option>)}
              </Select>
            </Field>
          )}
          {team.length > 1 && (
            <Field label={t("Untuk siapa", "For whom")} htmlFor={`${p}-for`}>
              <Select id={`${p}-for`} name="for" value={who} onChange={(e) => setPerson(e.target.value)} className={inputClass}>{people(team, me, t)}</Select>
            </Field>
          )}
          {!task && !team.length && doer && <p className="self-end pb-3 text-sm font-semibold text-emerald-800">{doer === me ? t("Untuk Anda", "For you") : t(`Untuk ${names[doer] ?? "rekan Anda"}`, `For ${names[doer] ?? "a colleague"}`)}</p>}
          {job === "money" && <p className="col-span-2 text-xs text-stone-600">{t("Tugas keuangan hanya terlihat oleh pemilik, admin, dan orang yang ditugaskan.", "Only the owner, admins and the person it's for see a finance task.")}</p>}
        </div>
      )}
      <Field label={t("Catatan (opsional)", "Notes (optional)")} htmlFor={`${p}-note`}>
        <input id={`${p}-note`} name="note" maxLength={500} defaultValue={task?.note ?? ""} className={inputClass} />
      </Field>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold">{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        <button type="button" onClick={() => onDone(null)} className="key key-plain key-small min-h-11 rounded-lg px-5 text-sm font-semibold">{t("Batal", "Cancel")}</button>
      </div>
    </form>
  );
}

export function TaskItem({ task: x, owner, rooms, today, team, me, kinds }: { task: Task; owner: boolean; rooms: Room[]; today: string; team: Person[]; me: string; kinds: boolean }) {
  const t = useT();
  const lang = useLang();
  const [mode, setMode] = useState<"done" | "edit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [forId, showFor] = useOptimistic(x.forId);
  const person = forId === me ? t("Anda", "you") : team.find((p) => p.id === forId)?.name;
  const give = (id: string) => start(async () => {
    showFor(id || null);
    setError(await giveTask(x.id, id || null).catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again.")));
  });
  const report = x.source === "report";
  const late = x.due !== null && x.due < today && x.status !== "done";
  const run = (status: Task["status"], form?: FormData) => start(async () => {
    const r = await setTask(x.id, status, form).catch(() => ({ error: t("Tidak terhubung. Coba lagi.", "No connection. Try again.") }));
    setError(r.error);
    if (!r.error) setMode(null);
  });
  const facts = [
    kinds && x.job && !report && jobText(x.job, t),
    x.room && t(`Kamar ${x.room}`, `Room ${x.room}`),
    report && t(`Laporan penghuni, ${kindText(x.kind!, t).toLowerCase()}, ${shortDate(x.createdAt.slice(0, 10), lang)}`, `Tenant report, ${kindText(x.kind!, t).toLowerCase()}, ${shortDate(x.createdAt.slice(0, 10), lang)}`),
    x.status !== "done" && x.due && (late ? t(`telat, seharusnya ${shortDate(x.due, lang)}`, `late, was due ${shortDate(x.due, lang)}`) : x.due === today ? t("hari ini", "today") : shortDate(x.due, lang)),
    x.repeat && repeatText(x.repeat, t),
    x.doneAt && t(`selesai ${shortDate(x.doneAt.slice(0, 10), lang)}${x.doneBy ? ` oleh ${x.doneBy}` : ""}`, `done ${shortDate(x.doneAt.slice(0, 10), lang)}${x.doneBy ? ` by ${x.doneBy}` : ""}`),
  ].filter(Boolean).join(" · ");
  if (mode === "edit") return <li className="p-3"><TaskForm id={x.id} task={x} rooms={rooms} today={today} kinds={kinds} onDone={() => setMode(null)} /></li>;
  const Icon = x.status === "done" ? Check : report ? MessageSquareWarning : ClipboardList;
  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className="flex items-start gap-3">
        <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + (x.status === "done" ? "bg-emerald-100 text-emerald-800" : report ? "bg-red-50 text-red-700" : "bg-cat-water text-cat-water-ink")}><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold leading-tight text-stone-900">{x.title}{x.status === "doing" && <span className="ml-2 inline-block rounded-full bg-gold-100 px-2 py-0.5 align-middle text-xs font-semibold text-gold-700">{t("Dikerjakan", "In progress")}</span>}</p>
          {person && !(owner && x.status !== "done") && <p className="mt-0.5 text-sm font-semibold text-emerald-800">{t(`Untuk ${person}`, `For ${person}`)}</p>}
          {facts && <p className={"mt-0.5 text-sm leading-snug " + (late ? "font-medium text-red-700" : "text-stone-600")}>{facts}</p>}
          {x.note && <p className="mt-1 text-sm text-stone-700">{x.note}</p>}
          {x.doneNote && <p className="mt-1 text-sm text-stone-700">{x.doneNote}</p>}
          {(x.photo || x.donePhoto) && (
            <div className="mt-2 flex gap-2">
              {x.photo && <Photo src={`/tugas/foto/${x.id}`} label={t("Foto laporan", "Photo of the problem")} />}
              {x.donePhoto && <Photo src={`/tugas/foto/${x.id}?selesai=1`} label={t("Foto setelah selesai", "Photo when done")} />}
            </div>
          )}
          {mode !== "done" && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {x.status === "open" && <button type="button" disabled={busy} onClick={() => run("doing")} className={small + "key-plain"}><Play className="h-4 w-4" aria-hidden="true" />{t("Kerjakan", "Start")}</button>}
              {x.status !== "done" && <button type="button" disabled={busy} onClick={() => setMode("done")} className={small + "key-teal"}><Check className="h-4 w-4" aria-hidden="true" />{t("Selesai", "Done")}</button>}
              {x.status === "done" && <button type="button" disabled={busy} onClick={() => run("open")} className={small + "key-plain"}><RotateCcw className="h-4 w-4" aria-hidden="true" />{t("Buka lagi", "Reopen")}</button>}
              {owner && !report && x.status !== "done" && <button type="button" onClick={() => setMode("edit")} aria-label={t(`Ubah ${x.title}`, `Edit ${x.title}`)} className="key key-plain key-small inline-flex h-11 w-11 items-center justify-center rounded-lg"><Pencil className="h-4 w-4" aria-hidden="true" /></button>}
              {owner && <ConfirmDelete compact label={t(`Hapus ${x.title}`, `Delete ${x.title}`)} onConfirm={() => deleteTask(x.id)} />}
              {owner && team.length > 1 && x.status !== "done" && (
                <div className="min-w-0 grow basis-32 sm:max-w-48"><Select aria-label={t(`Untuk siapa: ${x.title}`, `For whom: ${x.title}`)} value={forId ?? ""} disabled={busy} onChange={(e) => give(e.target.value)} className={inputClass}>{people(team, me, t, true)}</Select></div>
              )}
            </div>
          )}
          {mode === "done" && (
            <form className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const f = form.get("photo");
                if (f instanceof File && f.size > 0) form.set("photo", await shrinkImage(f));
                run("done", form);
              }}>
              <input name="note" maxLength={300} aria-label={t("Catatan (opsional)", "Notes (optional)")} placeholder={t("Catatan (opsional)", "Notes (optional)")} className={inputClass} />
              <PhotoField />
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className={small + "key-teal"}>{busy ? t("Menyimpan…", "Saving…") : t("Tandai selesai", "Mark as done")}</button>
                <button type="button" onClick={() => setMode(null)} className={small + "key-plain"}>{t("Batal", "Cancel")}</button>
              </div>
            </form>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </li>
  );
}

function Photo({ src, label }: { src: string; label: string }) {
  return (
    <a href={src} target="_blank" rel="noopener" className="block h-20 w-20 overflow-hidden rounded-xl ring-1 ring-stone-200">
      {/* eslint-disable-next-line @next/next/no-img-element -- private picture from the database */}
      <img src={src} alt={label} loading="lazy" className="h-full w-full object-cover" />
    </a>
  );
}

// One photo, optional; its name shows what was picked.
function PhotoField() {
  const t = useT();
  const [name, setName] = useState<string | null>(null);
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 focus-within:ring-2 focus-within:ring-brand">
      <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{name ?? t("Foto hasilnya (opsional)", "Photo of the result (optional)")}</span>
      <input type="file" name="photo" accept="image/*" className="sr-only" onChange={(e) => setName(e.target.files?.[0]?.name ?? null)} />
    </label>
  );
}

export function ReportsSwitch({ on }: { on: boolean }) {
  const t = useT();
  const [shown, show] = useOptimistic(on);
  const [ask, popup] = useAsk();
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button type="button" role="switch" aria-checked={shown} onClick={() => {
        const run = () => start(async () => { show(!on); setError((await setReports(!on)).error); });
        if (!on) return run();
        ask({ title: t("Matikan laporan lewat QR?", "Switch off QR reports?"), body: t("Semua QR kamar yang sudah dicetak langsung tidak berlaku. Kalau dinyalakan lagi, QR-nya harus dicetak ulang.", "Every printed room QR stops working at once. Switched on again, they have to be printed again."), yes: t("Ya, matikan", "Yes, switch off"), run });
      }} className="flex min-h-11 w-full items-center gap-3 text-left">
        <span aria-hidden="true" className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors " + (shown ? "bg-emerald-600" : "bg-stone-300")}><span className={"absolute top-0.5 h-5 w-5 rounded-full bg-snow shadow transition-all " + (shown ? "left-[1.375rem]" : "left-0.5")} /></span>
        <span>
          <span className="block text-sm font-semibold text-stone-900">{t("Penghuni boleh melapor lewat QR kamar", "Tenants may report with their room's QR code")}</span>
          <span className="block text-sm text-stone-600">{shown ? t("Laporannya masuk ke daftar tugas di atas. Dimatikan = semua QR langsung tidak berlaku.", "Reports join the tasks above. Switched off, every QR stops working at once.") : t("Mati. Nyalakan untuk membuat QR tiap kamar; penghuni tidak perlu akun.", "Off. Switch on to make a QR for each room; tenants need no account.")}</span>
        </span>
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      {popup}
    </div>
  );
}
