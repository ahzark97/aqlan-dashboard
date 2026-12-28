"use client";

import { waChat } from "@/lib/wa-link";
import { Select } from "@/components/select";
import { fillTemplate } from "@/lib/templates";
import { useActionState, useState } from "react";
import { MessageCircle, PartyPopper, Plus } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { DateInput, MoneyInput, inputClass, invalidProps } from "@/components/form-fields";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ServiceIcon } from "@/components/service-look";
import { rupiahText } from "@/lib/money-client";
import { locale } from "@/lib/i18n-shared";
import { deleteServiceJob, recordUpkeep, type ServiceState } from "../services-actions";
import { keepOnError } from "@/lib/submit";

export type UpkeepTile = {
  id: string;
  name: string;
  price: number | null; // usual price; null for staff or not set
  vendor: string | null;
  phone: string | null;
  lastDone: string | null;
  count: number;
};
export type UpkeepJob = { id: string; name: string; done_on: string; room: string | null; amount: number | null; note: string | null };

// Building upkeep as friendly tiles: tap "Catat" on one to record it (the
// usual price fills the cost), and a short history the owner can undo.
export function UpkeepBoard({ tiles, recent, rooms, today, owner, vendorBody, kos }: { tiles: UpkeepTile[]; recent: UpkeepJob[]; rooms: string[]; today: string; owner: boolean; vendorBody: string; kos: string }) {
  const t = useT();
  const lang = useLang();
  const [picked, setPicked] = useState<string | null>(null);
  const [seen, setSeen] = useState<ServiceState | null>(null);
  const [state, action, pending] = useActionState(recordUpkeep, { error: null } as ServiceState);
  const saved = Boolean(state.ok) && state !== seen;
  const open = picked !== null && !saved;
  const tile = tiles.find((x) => x.id === picked);
  const short = (iso: string) =>
    new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const ago = (iso: string) => {
    const days = Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000);
    if (days <= 0) return t("hari ini", "today");
    if (days < 31) return t(`${days} hari lalu`, `${days} days ago`);
    const m = Math.round(days / 30);
    return t(`${m} bulan lalu`, `${m} month${m === 1 ? "" : "s"} ago`);
  };
  const choose = (id: string) => { setPicked(id); setSeen(state); };

  return (
    <div className="space-y-5 p-4 sm:p-5">
      {saved && state.ok && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <PartyPopper className="h-5 w-5 shrink-0" aria-hidden="true" />
          {state.ok}
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((s) => (
          <li key={s.id} className={"flex flex-col gap-3 rounded-2xl p-4 ring-1 " + (picked === s.id && open ? "bg-white ring-2 ring-brand" : "bg-stone-50 ring-stone-200")}>
            <div className="flex items-start gap-3">
              <ServiceIcon name={s.name} kind="upkeep" size="lg" />
              <div className="min-w-0">
                <p className="font-semibold text-stone-900">{s.name}</p>
                <p className="text-sm text-stone-600">
                  {s.lastDone ? t(`Terakhir ${ago(s.lastDone)}`, `Last done ${ago(s.lastDone)}`) : t("Belum pernah dicatat", "Never recorded")}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                  {s.price != null && <span className="rounded-full bg-white px-2 py-0.5 font-semibold tabular-nums text-stone-800 ring-1 ring-stone-200">±{rupiahText(s.price)}</span>}
                  {s.count > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-stone-600 ring-1 ring-stone-200">{t(`${s.count}× dicatat`, `${s.count}× recorded`)}</span>}
                  {s.vendor && <span className="rounded-full bg-white px-2 py-0.5 text-stone-600 ring-1 ring-stone-200">{s.vendor}</span>}
                </div>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              {owner && (
                <button type="button" onClick={() => choose(s.id)}
                  className="key key-teal key-small inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t("Catat", "Record")}
                </button>
              )}
              {s.phone && (
                <a href={waChat(s.phone, fillTemplate(vendorBody, { vendor: s.vendor ?? "", pekerjaan: s.name.toLowerCase(), kos }))}
                  target="_blank" rel="noopener noreferrer"
                  className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  WhatsApp
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>

      {open && tile && (
        <form key={tile.id} action={action} onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <input type="hidden" name="service_id" value={tile.id} />
          <p className="flex items-center gap-2 font-semibold text-stone-900">
            <ServiceIcon name={tile.name} kind="upkeep" size="sm" />
            {t(`Catat ${tile.name}`, `Record ${tile.name}`)}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-stone-700">{t("Tanggal", "Date")}</span>
              <DateInput id="up_date" name="done_on" required max={today} defaultValue={today} invalid={invalidProps(state, "up_date")} />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-stone-700">{t("Kamar", "Room")}</span>
              <Select id="up_room" name="room" defaultValue="" className={inputClass}>
                <option value="">{t("Seluruh gedung", "Whole building")}</option>
                {rooms.map((c) => (
                  <option key={c} value={c}>{t("Kamar", "Room")} {c}</option>
                ))}
              </Select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-stone-700">{t("Biaya", "Cost")}</span>
              <MoneyInput id="up_cost" name="cost" required={false} placeholder="0" defaultValue={tile.price ?? undefined} invalid={invalidProps(state, "up_cost")} />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-stone-700">{t("Catatan (opsional)", "Notes (optional)")}</span>
            <input name="note" maxLength={120} className={inputClass} />
          </label>
          <p className="text-xs text-stone-600">
            {t("Biaya jadi pengeluaran di Laporan Keuangan, jadi mengurangi laba. Jangan dicatat lagi di Biaya operasional.", "The cost becomes an expense in the Financial Report, so it lowers profit. Don't record it again in Operating costs.")}
          </p>
          {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-full px-6 text-sm font-semibold">
              {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
            </button>
            <button type="button" onClick={() => setPicked(null)} className="key key-plain key-small min-h-11 rounded-full px-5 text-sm font-semibold">
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}

      {recent.length > 0 && (
        <div>
          <h3 className="mb-2 text-base text-stone-700">{t("Riwayat", "History")}</h3>
          <ul className="divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
            {recent.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <ServiceIcon name={j.name} kind="upkeep" size="sm" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium text-stone-900">{j.name}</span>
                  <span className="block text-xs text-stone-600">
                    {short(j.done_on)}
                    {j.room ? ` · ${t("kamar", "room")} ${j.room}` : ` · ${t("seluruh gedung", "whole building")}`}
                    {j.note ? ` · ${j.note}` : ""}
                  </span>
                </span>
                {j.amount != null && j.amount > 0 && <span className="text-sm font-semibold tabular-nums text-stone-900">{rupiahText(j.amount)}</span>}
                {owner && (
                  <ConfirmDelete compact label={t(`Hapus catatan ${j.name}`, `Delete ${j.name} record`)}
                    question={j.amount ? t("Pengeluarannya ikut hilang. Tidak bisa dibatalkan.", "Its expense goes too. This can't be undone.") : undefined}
                    onConfirm={() => deleteServiceJob(j.id)} />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
