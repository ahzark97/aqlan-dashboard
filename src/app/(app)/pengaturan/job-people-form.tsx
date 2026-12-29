"use client";

import { useState, useTransition } from "react";
import { UsersRound } from "lucide-react";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { Select } from "@/components/select";
import { JOBS, jobText, type Job, type JobPeople } from "@/lib/tasks";
import { saveJobPeople } from "./actions";

export type TeamMember = { id: string; name: string; me: boolean; role: "owner" | "cleaner" | "caretaker" | "admin" };
const HINT: Record<Job, [string, string]> = {
  clean: ["Sampah, dapur, siapkan kamar", "Rubbish, kitchen, rooms to get ready"],
  money: ["Tagihan dan pembayaran. Tertutup untuk staf lain.", "Bills and payments. Hidden from other staff."],
  home: ["Kunci, CCTV, gerbang, tamu", "Keys, CCTV, gate, guests"],
  repair: ["AC, air, listrik, laporan penghuni", "AC, water, power, tenant reports"],
};
const ROLE: Record<Job, TeamMember["role"]> = { clean: "cleaner", money: "admin", home: "caretaker", repair: "caretaker" };

// Owner only: who does which kind of work (docs/TASKS-SPEC.md). Until it is
// saved the fields hold a suggestion: the only person with the fitting role.
export function JobPeopleForm({ saved, team }: { saved: JobPeople | null; team: TeamMember[] }) {
  const t = useT();
  const first = (j: Job) => {
    if (saved) return saved[j] ?? "";
    const fit = team.filter((p) => p.role === ROLE[j]);
    return fit.length === 1 ? fit[0].id : "";
  };
  const [who, setWho] = useState<Record<Job, string>>(() => ({ clean: first("clean"), money: first("money"), home: first("home"), repair: first("repair") }));
  const [used, setUsed] = useState(saved !== null);
  const [said, setSaid] = useState<{ ok?: string; error?: string | null }>({});
  const [busy, start] = useTransition();
  const save = () => start(async () => {
    const error = await saveJobPeople(who).catch(() => t("Tidak terhubung. Coba lagi.", "No connection. Try again."));
    setSaid(error ? { error } : { ok: t("Tersimpan. Berlaku untuk tugas baru.", "Saved. Applies to new tasks.") });
    if (!error) setUsed(true);
  });
  return (
    <section id="s-jobs" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-pay text-cat-pay-ink"><UsersRound className="h-4 w-4" aria-hidden="true" /></span>
          <h2 className="text-lg">{t("Siapa mengerjakan apa", "Who does what")}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{t("Tugas baru dan laporan penghuni langsung untuk orangnya. Tetap bisa diganti per tugas.", "New tasks and tenant reports go straight to this person. You can still change it per task.")}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 *:min-w-0">
          {JOBS.map((j) => (
            <Field key={j} label={jobText(j, t)} htmlFor={`job-${j}`}>
              <Select id={`job-${j}`} value={who[j]} onChange={(e) => { const v = e.target.value; setWho((w) => ({ ...w, [j]: v })); setSaid({}); }} className={inputClass}>
                <option value="">{j === "money" ? t("Pemilik dan admin", "Owner and admin") : t("Semua orang", "Everyone")}</option>
                {team.filter((p) => j !== "money" || p.role === "owner" || p.role === "admin").map((p) => <option key={p.id} value={p.id}>{p.me ? t("Saya", "Me") : p.name}</option>)}
              </Select>
              <span className="mt-1 block text-xs text-stone-600">{t(...HINT[j])}</span>
            </Field>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="key key-teal key-small min-h-11 rounded-lg px-4 text-sm font-semibold">{busy ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
          {!used && !said.error && <p className="text-sm text-gold-700">{t("Ini saran dari peran staf. Tekan Simpan untuk memakainya.", "Suggested from your staff's roles. Press Save to use it.")}</p>}
          {said.ok && <p role="status" className="text-sm text-emerald-800">{said.ok}</p>}
          {said.error && <p role="alert" className="text-sm text-red-700">{said.error}</p>}
        </div>
      </form>
    </section>
  );
}
