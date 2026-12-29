"use client";

import { waChat } from "@/lib/wa-link";
import { startTransition, useActionState, useOptimistic, useState, useTransition } from "react";
import { CopyButton } from "@/components/copy-button";
import { useT, useWaiting } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { wakeTips } from "../../feature-tip";
import { WaitingPopup } from "../../waiting-popup";
import { cancelInvite, inviteStaff, removeStaff, renewInvite, setStaffFinance, setStaffRole, type InviteState } from "./actions";
import { inputClass } from "@/components/form-fields";
import { Select } from "@/components/select";
import type { StaffRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/staff-roles";
import { keepOnError } from "@/lib/submit";
import { Brush, KeyRound, UserCog } from "lucide-react";

const START: InviteState = { error: null };

// Same look as the monthly fees switch.
function Knob({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={"switch relative h-6 w-11 shrink-0 rounded-full transition-colors " + (on ? "bg-emerald-600" : "bg-stone-300")}>
      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] " + (on ? "left-[1.375rem]" : "left-0.5")} />
    </span>
  );
}

// May this person look at the money? Saves on tap.
export function FinanceSwitch({ id, name, on, admin = false }: { id: string; name: string; on: boolean; admin?: boolean }) {
  const [shown, show] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  const t = useT();
  const save = () => start(async () => {
    show(!shown);
    setError((await setStaffFinance(id, !shown)).error);
  });
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label={admin ? t(`${name} boleh lihat laporan untung`, `${name} may see the profit reports`) : t(`${name} boleh lihat keuangan`, `${name} may see the money`)}
        disabled={pending}
        onClick={() => shown ? save() : ask({ title: admin ? t(`Tampilkan laporan untung ke ${name}?`, `Show the profit reports to ${name}?`) : t(`Tampilkan keuangan ke ${name}?`, `Show the money to ${name}?`), body: admin ? t("Ia bisa melihat pemasukan, laba, dan laporan keuangan.", "They can see income, profit and the financial reports.") : t("Ia bisa melihat pembayaran, biaya operasional, dan laporan. Hanya melihat, tidak bisa mengubah.", "They can see payments, operating costs and reports. View only, no changes."), yes: t("Ya, tampilkan", "Yes, show"), danger: false, run: save })}
        className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-left text-sm text-stone-700"
      >
        <Knob on={shown} />
        {admin ? (shown ? t("Boleh lihat laporan untung", "Can see the profit reports") : t("Laporan untung disembunyikan", "Profit reports are hidden")) : shown ? t("Boleh lihat keuangan", "Can see the money") : t("Keuangan disembunyikan", "Money is hidden")}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {popup}
    </div>
  );
}

const ROLE_ICON = { cleaner: Brush, caretaker: KeyRound, admin: UserCog };

// Another role for someone who works here already. Asks first.
export function RoleSelect({ id, name, role }: { id: string; name: string; role: StaffRole }) {
  const t = useT();
  const [shown, show] = useOptimistic(role);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ask, popup] = useAsk();
  const change = (next: string) => {
    const r = STAFF_ROLES.find((x) => x.id === next);
    if (!r || r.id === shown) return;
    ask({
      title: t(`Jadikan ${name} ${r.name[0].toLowerCase()}?`, `Make ${name} ${r.id === "admin" ? "an" : "a"} ${r.name[1].toLowerCase()}?`),
      body: `${t(...r.can)} ${t(...r.not)}`,
      yes: t("Ya, ubah", "Yes, change"),
      run: () => start(async () => { show(r.id); setError((await setStaffRole(id, r.id)).error); }),
    });
  };
  return (
    <div className="w-40">
      <Select className={inputClass} aria-label={t(`Peran ${name}`, `${name}'s role`)} value={shown} disabled={pending} onChange={(e) => change(e.target.value)}>
        {STAFF_ROLES.map((r) => <option key={r.id} value={r.id}>{t(...r.name)}</option>)}
      </Select>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {popup}
    </div>
  );
}

export function InviteForm({ kos }: { kos: string }) {
  const [state, action, pending] = useActionState(inviteStaff, START);
  const [name, setName] = useState("");
  const [money, setMoney] = useState(false);
  const [role, setRole] = useState<StaffRole>("caretaker");
  const t = useT();
  const waiting = useWaiting();
  const [read, setRead] = useState<string | null>(null); // the link whose popup was closed
  return (
    <div className="space-y-4">
      {waiting && state.link && state.link !== read && <WaitingPopup key={state.link} invited={state.name || t("staf", "your staff")} onClose={() => setRead(state.link ?? null)} />}
      <form action={action} onSubmit={keepOnError(action)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="sf-nama" className="block text-sm font-medium text-stone-700">{t("Nama staf", "Staff name")}</label>
          <input
            id="sf-nama"
            name="nama"
            maxLength={60}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
          />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-stone-700">{t("Perannya", "Their role")}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {STAFF_ROLES.map((r) => {
              const Icon = ROLE_ICON[r.id], on = r.id === role;
              return (
                <label key={r.id} className={"key key-small flex cursor-pointer items-start gap-2.5 rounded-xl p-3 text-left has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-500 " + (on ? "key-teal key-down" : "key-plain")}>
                  <input type="radio" name="peran" value={r.id} checked={on} onChange={() => setRole(r.id)} className="sr-only" />
                  <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 text-xs font-normal leading-snug"><span className="mb-0.5 block text-sm font-semibold">{t(...r.name)}</span>{t(...r.can)} {t(...r.not)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <input type="hidden" name="keuangan" value={money && role !== "cleaner" ? "on" : ""} />
        {role !== "cleaner" && (
        <button type="button" role="switch" aria-checked={money} aria-labelledby="sf-uang" aria-describedby="sf-uang-ket" onClick={() => setMoney(!money)} className="flex min-h-11 items-start gap-3 rounded-lg text-left">
          <Knob on={money} />
          <span className="text-sm">
            <span id="sf-uang" className="block font-medium text-stone-900">{role === "admin" ? t("Boleh lihat laporan untung", "Can see the profit reports") : t("Boleh lihat keuangan", "Can see the money")}</span>
            <span id="sf-uang-ket" className="block text-stone-600">{role === "admin" ? t("Pemasukan dan laba. Tagihan dan biaya selalu bisa dilihat admin.", "Income and profit. An admin always sees bills and costs.") : t("Pembayaran, biaya operasional, dan laporan. Hanya melihat, tidak bisa mengubah.", "Payments, operating costs and reports. View only, no changes.")}</span>
          </span>
        </button>
        )}
        <button type="submit" disabled={pending} className="key key-teal key-small inline-flex min-h-11 items-center rounded-xl px-5 font-semibold">
          {pending ? t("Membuat…", "Creating…") : t("Buat undangan", "Create invite")}
        </button>
      </form>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.link && <LinkBox kos={kos} name={state.name ?? ""} link={state.link} />}
    </div>
  );
}

// While waiting for access: nothing more to do here.
export function DoneWaiting() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="key key-teal inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">{t("Selesai", "Done")}</button>
      {open && <WaitingPopup onClose={() => setOpen(false)} />}
    </>
  );
}

// The invite link, shown once, ready to send.
function LinkBox({ kos, name, link }: { kos: string; name: string; link: string }) {
  const t = useT();
  return (
    <div role="status" className="space-y-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
      <p className="text-sm text-stone-700">
        {t(`Kirim tautan ini ke ${name}. Hanya tampil sekali, berlaku 7 hari, dan hanya bisa dipakai satu orang.`, `Send this link to ${name}. It shows only once, works for 7 days, and only for one person.`)}
      </p>
      <p className="break-all rounded-lg bg-white px-3 py-2 text-xs text-stone-700 ring-1 ring-stone-200">{link}</p>
      {/* The invite is on its way: a good moment to show what comes next. */}
      <div className="flex flex-wrap gap-2" onClick={wakeTips}>
        <a
          href={waChat(null, t(`Halo ${name}, ini undangan staf ${kos} di Kozin: ${link}`, `Hi ${name}, here's your staff invite for ${kos} on Kozin: ${link}`))}
          target="_blank"
          rel="noopener noreferrer"
          className="key key-green key-small inline-flex min-h-11 items-center rounded-xl px-4 font-semibold"
        >
          {t("Kirim lewat WhatsApp", "Send on WhatsApp")}
        </a>
        <CopyButton text={link} label={t("Salin tautan", "Copy link")} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold" />
      </div>
    </div>
  );
}

// Someone who hasn't joined yet: a new link if theirs got lost, or cancel.
export function InviteActions({ id, name, kos }: { id: string; name: string; kos: string }) {
  const [fresh, renew, renewing] = useActionState(renewInvite, START);
  const [gone, cancel, cancelling] = useActionState(cancelInvite, START);
  const t = useT();
  const btn = "key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ";
  const error = gone.error ?? fresh.error;
  const [ask, popup] = useAsk();
  const send = (act: (f: FormData) => void) => () => { const f = new FormData(); f.set("id", id); startTransition(() => act(f)); };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={renewing || cancelling} className={btn}
          onClick={() => ask({ title: t(`Buat tautan baru untuk ${name}?`, `New link for ${name}?`), body: t("Tautan undangan yang lama langsung tidak berlaku.", "The old invite link stops working at once."), yes: t("Ya, buat baru", "Yes, make a new one"), danger: false, run: send(renew) })}>
          {renewing ? t("Membuat…", "Creating…") : t("Tautan baru", "New link")}
        </button>
        <button type="button" disabled={renewing || cancelling} className={btn + "key-danger"}
          onClick={() => ask({ title: t(`Batalkan undangan ${name}?`, `Cancel ${name}'s invite?`), body: t("Tautannya langsung tidak berlaku. Anda bisa mengundang lagi nanti.", "The link stops working at once. You can invite them again later."), yes: t("Ya, batalkan undangan", "Yes, cancel invite"), run: send(cancel) })}>
          {t("Batalkan undangan", "Cancel invite")}
        </button>
      </div>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
      {fresh.link && <div className="w-full"><LinkBox kos={kos} name={name} link={fresh.link} /></div>}
      {popup}
    </>
  );
}

// Asks first, so nobody loses access by accident.
export function RemoveStaff({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(removeStaff, START);
  const [ask, popup] = useAsk();
  const t = useT();
  return (
    <>
      <button type="button" disabled={pending} className="key key-plain key-danger key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold"
        onClick={() => ask({
          title: t(`Hentikan akses ${name}?`, `Stop ${name}'s access?`),
          body: t("Ia langsung keluar dari Kozin dan tidak bisa masuk lagi. Catatan yang pernah dibuatnya tetap ada.", "They are signed out at once and can't get back in. What they recorded stays."),
          yes: t("Ya, hentikan", "Yes, stop"),
          run: () => { const f = new FormData(); f.set("id", id); startTransition(() => action(f)); },
        })}>
        {pending ? t("Menghentikan…", "Stopping…") : t("Hentikan akses", "Stop access")}
      </button>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {popup}
    </>
  );
}
