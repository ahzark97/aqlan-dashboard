"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { DateInput, MoneyInput, inputClass, invalidProps } from "@/components/form-fields";
import { recordUpkeep, type ServiceState } from "../services-actions";

// "Catat servis": pick the service, date, room or whole building, cost.
export function UpkeepForm({ services, rooms, today }: { services: { id: string; name: string }[]; rooms: string[]; today: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<ServiceState | null>(null);
  const [state, action, pending] = useActionState(recordUpkeep, { error: null } as ServiceState);
  const saved = Boolean(state.ok) && state !== seen;

  if (!open || saved) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => { setOpen(true); setSeen(state); }}
          className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover">
          {t("Catat servis", "Record a service")}
        </button>
        {saved && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("Servis", "Service")}</span>
          <select id="up_service" name="service_id" required className={inputClass} {...invalidProps(state, "up_service")}>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("Tanggal", "Date")}</span>
          <DateInput id="up_date" name="done_on" required max={today} defaultValue={today} invalid={invalidProps(state, "up_date")} />
        </label>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("Kamar", "Room")}</span>
          <select id="up_room" name="room" defaultValue="" className={inputClass}>
            <option value="">{t("Seluruh gedung", "Whole building")}</option>
            {rooms.map((c) => (
              <option key={c} value={c}>{t("Kamar", "Room")} {c}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("Biaya (boleh 0)", "Cost (0 is fine)")}</span>
          <MoneyInput id="up_cost" name="cost" required={false} placeholder="0" invalid={invalidProps(state, "up_cost")} />
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-stone-700">{t("Catatan (opsional)", "Notes (optional)")}</span>
        <input name="note" maxLength={120} className={inputClass} />
      </label>
      <p className="text-xs text-stone-600">
        {t("Biaya masuk ke pengeluaran di Laporan Keuangan. Jangan dicatat lagi di Bill Bulanan.", "The cost goes into expenses in the Financial Report. Don't record it again in Monthly Bills.")}
      </p>
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}
