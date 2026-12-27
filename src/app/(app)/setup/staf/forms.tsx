"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { CopyButton } from "@/components/copy-button";
import { useT, useWaiting } from "@/components/lang-provider";
import { WaitingPopup } from "../../waiting-popup";
import { cancelInvite, inviteStaff, removeStaff, renewInvite, setStaffFinance, type InviteState } from "./actions";
import { keepOnError } from "@/lib/submit";

const START: InviteState = { error: null };

// Same look as the monthly fees switch.
function Knob({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={"relative h-6 w-11 shrink-0 rounded-full transition-colors " + (on ? "bg-emerald-600" : "bg-stone-300")}>
      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] " + (on ? "left-[1.375rem]" : "left-0.5")} />
    </span>
  );
}

// May this person look at the money? Saves on tap.
export function FinanceSwitch({ id, name, on }: { id: string; name: string; on: boolean }) {
  const [shown, show] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const t = useT();
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label={t(`${name} boleh lihat keuangan`, `${name} may see the money`)}
        disabled={pending}
        onClick={() =>
          start(async () => {
            show(!shown);
            setError((await setStaffFinance(id, !shown)).error);
          })
        }
        className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-left text-sm text-stone-700"
      >
        <Knob on={shown} />
        {shown ? t("Boleh lihat keuangan", "Can see the money") : t("Keuangan disembunyikan", "Money is hidden")}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function InviteForm({ kos }: { kos: string }) {
  const [state, action, pending] = useActionState(inviteStaff, START);
  const [name, setName] = useState("");
  const [money, setMoney] = useState(false);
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
        <input type="hidden" name="keuangan" value={money ? "on" : ""} />
        <button type="button" role="switch" aria-checked={money} aria-labelledby="sf-uang" aria-describedby="sf-uang-ket" onClick={() => setMoney(!money)} className="flex min-h-11 items-start gap-3 rounded-lg text-left">
          <Knob on={money} />
          <span className="text-sm">
            <span id="sf-uang" className="block font-medium text-stone-900">{t("Boleh lihat keuangan", "Can see the money")}</span>
            <span id="sf-uang-ket" className="block text-stone-600">{t("Pembayaran, biaya operasional, dan laporan. Hanya melihat, tidak bisa mengubah.", "Payments, operating costs and reports. View only, no changes.")}</span>
          </span>
        </button>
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
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(t(`Halo ${name}, ini undangan staf ${kos} di Kozin: ${link}`, `Hi ${name}, here's your staff invite for ${kos} on Kozin: ${link}`))}`}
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
  const btn = "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold disabled:opacity-60 ";
  const error = gone.error ?? fresh.error;
  return (
    <>
      <div className="-mx-3 flex flex-wrap sm:mx-0">
        <form action={renew}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={renewing || cancelling} className={btn + "text-emerald-800 hover:bg-emerald-50"}>{renewing ? t("Membuat…", "Creating…") : t("Tautan baru", "New link")}</button>
        </form>
        <form action={cancel}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={renewing || cancelling} className={btn + "text-stone-700 hover:bg-stone-100"}>{t("Batalkan undangan", "Cancel invite")}</button>
        </form>
      </div>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
      {fresh.link && <div className="w-full"><LinkBox kos={kos} name={name} link={fresh.link} /></div>}
    </>
  );
}

// Two taps, so nobody loses access by accident.
export function RemoveStaff({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(removeStaff, START);
  const [sure, setSure] = useState(false);
  const t = useT();
  const btn = "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ";
  if (!sure) {
    return (
      <button type="button" onClick={() => setSure(true)} className={btn + "text-red-700 hover:bg-red-50"}>
        {t("Hentikan akses", "Stop access")}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className={btn + "bg-red-700 text-white hover:bg-red-800 disabled:opacity-60"}>
        {t(`Ya, hentikan ${name}`, `Yes, stop ${name}`)}
      </button>
      <button type="button" onClick={() => setSure(false)} className={btn + "text-stone-700 ring-1 ring-stone-300"}>{t("Batal", "Cancel")}</button>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
