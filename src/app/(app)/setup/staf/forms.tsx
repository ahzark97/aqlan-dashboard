"use client";

import { useActionState, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { useT } from "@/components/lang-provider";
import { inviteStaff, removeStaff, type InviteState } from "./actions";

const START: InviteState = { error: null };

export function InviteForm({ kos }: { kos: string }) {
  const [state, action, pending] = useActionState(inviteStaff, START);
  const [name, setName] = useState("");
  const t = useT();
  return (
    <div className="space-y-4">
      <form action={action} className="flex flex-wrap items-end gap-3" noValidate>
        <div className="min-w-0 flex-1 basis-56 space-y-1.5">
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
        <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Membuat…", "Creating…") : t("Buat undangan", "Create invite")}
        </button>
      </form>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.link && (
        <div role="status" className="space-y-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <p className="text-sm text-stone-700">
            {t(`Kirim tautan ini ke ${state.name}. Hanya tampil sekali, berlaku 7 hari, dan hanya bisa dipakai satu orang.`, `Send this link to ${state.name}. It shows only once, works for 7 days, and only for one person.`)}
          </p>
          <p className="break-all rounded-lg bg-white px-3 py-2 text-xs text-stone-700 ring-1 ring-stone-200">{state.link}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(t(`Halo ${state.name}, ini undangan staf ${kos} di Kozin: ${state.link}`, `Hi ${state.name}, here's your staff invite for ${kos} on Kozin: ${state.link}`))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-xl bg-[#1f7a4d] px-4 font-semibold text-white hover:bg-[#19653f]"
            >
              {t("Kirim lewat WhatsApp", "Send on WhatsApp")}
            </a>
            <CopyButton text={state.link} label={t("Salin tautan", "Copy link")} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold text-stone-800 ring-1 ring-stone-300 hover:ring-stone-400" />
          </div>
        </div>
      )}
    </div>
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
