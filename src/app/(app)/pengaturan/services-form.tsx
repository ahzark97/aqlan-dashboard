"use client";

import { useActionState, useState, useTransition } from "react";
import { Droplets, Wrench } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { rupiahText } from "@/lib/money-client";
import { TENANT_PRESETS, UPKEEP_PRESETS, type Service, type ServiceKind } from "@/lib/services";
import { saveService, setServiceActive, type ServiceState } from "../services-actions";

const quiet = "min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100";

// Pengaturan → Penjaga & servis: the owner's own list of services. Building
// upkeep (vendor, repeat) and tenant services (price per unit).
export function ServicesForm({ services }: { services: Service[] }) {
  const t = useT();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group
        kind="upkeep"
        title={t("Servis gedung", "Building upkeep")}
        hint={t("Kuras toren, pest control, tukang listrik… Biayanya masuk ke pengeluaran.", "Tank cleaning, pest control, electricians… Costs go into expenses.")}
        services={services.filter((s) => s.kind === "upkeep")}
      />
      <Group
        kind="tenant"
        title={t("Layanan untuk penghuni", "Services for tenants")}
        hint={t("Galon, gas, laundry… Ditagihkan ke penghuni lewat Kozin.", "Gallons, gas, laundry… Billed to the tenant through Kozin.")}
        services={services.filter((s) => s.kind === "tenant")}
      />
    </div>
  );
}

function Group({ kind, title, hint, services }: { kind: ServiceKind; title: string; hint: string; services: Service[] }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const Icon = kind === "upkeep" ? Wrench : Droplets;
  return (
    <section id={kind === "upkeep" ? "s-upkeep" : "s-layanan"} className="scroll-mt-6 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <div>
        <div className="flex items-center gap-2.5">
          <span className={"inline-flex h-8 w-8 items-center justify-center rounded-lg " + (kind === "upkeep" ? "bg-cat-water text-cat-water-ink" : "bg-cat-online text-cat-online-ink")}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-base">{title}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{hint}</p>
      </div>

      {services.length === 0 && !adding && <p className="text-sm text-stone-600">{t("Belum ada.", "None yet.")}</p>}
      <ul className="space-y-2">
        {services.map((s) =>
          editing === s.id ? (
            <li key={s.id}>
              <ServiceEditor kind={kind} service={s} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={s.id}>
              <Row service={s} onEdit={() => setEditing(s.id)} />
            </li>
          ),
        )}
      </ul>

      {adding ? (
        <ServiceEditor kind={kind} onDone={() => setAdding(false)} />
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50">
          + {kind === "upkeep" ? t("Tambah servis", "Add a service") : t("Tambah layanan", "Add a service")}
        </button>
      )}
    </section>
  );
}

function Row({ service: s, onEdit }: { service: Service; onEdit: () => void }) {
  const t = useT();
  const [pending, start] = useTransition();
  const detail =
    s.kind === "tenant"
      ? `${rupiahText(s.unit_price ?? 0)} / ${s.unit_label}`
      : [s.repeat_months ? t(`tiap ${s.repeat_months} bulan`, `every ${s.repeat_months} months`) : t("kalau perlu", "when needed"), s.vendor_name]
          .filter(Boolean)
          .join(" · ");
  return (
    <div className={"flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-1.5 ring-1 ring-stone-200 " + (s.active ? "bg-stone-50" : "bg-white opacity-60")}>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-stone-900">
          {s.name} {!s.active && <span className="font-normal text-stone-500">({t("disembunyikan", "hidden")})</span>}
        </span>
        <span className="block text-xs text-stone-600">{detail}</span>
      </span>
      <span className="flex gap-1">
        <button type="button" onClick={onEdit} className={quiet}>{t("Ubah", "Edit")}</button>
        <button type="button" disabled={pending} onClick={() => start(() => setServiceActive(s.id, !s.active))} className={quiet}>
          {s.active ? t("Sembunyikan", "Hide") : t("Tampilkan", "Show")}
        </button>
      </span>
    </div>
  );
}

function ServiceEditor({ kind, service, onDone }: { kind: ServiceKind; service?: Service; onDone: () => void }) {
  const t = useT();
  const lang = useLang();
  const [state, action, pending] = useActionState(async (prev: ServiceState, data: FormData) => {
    const r = await saveService(prev, data);
    if (!r.error) onDone();
    return r;
  }, { error: null } as ServiceState);
  const presets = kind === "upkeep" ? UPKEEP_PRESETS : TENANT_PRESETS;
  const pick = (p: [string, string]) => (lang === "en" ? p[1] : p[0]);
  // Picking a preset fills the name (and unit or repeat); "custom" leaves them empty.
  const [preset, setPreset] = useState(service ? "" : "0");
  const chosen = preset === "" || preset === "custom" ? null : presets[Number(preset)];
  const formKey = service?.id ?? `new-${preset}`;

  return (
    <form action={action} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <input type="hidden" name="kind" value={kind} />
      {service && <input type="hidden" name="id" value={service.id} />}
      {!service && (
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("Pilih", "Choose")}</span>
          <select value={preset} onChange={(e) => setPreset(e.target.value)} className={inputClass}>
            {presets.map((p, i) => (
              <option key={i} value={String(i)}>{pick(p.name)}</option>
            ))}
            <option value="custom">{t("Lainnya (tulis sendiri)", "Other (type your own)")}</option>
          </select>
        </label>
      )}
      <div key={formKey} className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-medium text-stone-700">{t("Nama", "Name")}</span>
          <input id="svc_name" name="name" required maxLength={60} defaultValue={service?.name ?? (chosen ? pick(chosen.name) : "")}
            className={inputClass} {...invalidProps(state, "svc_name")} />
        </label>
        {kind === "tenant" ? (
          <>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-stone-700">{t("Harga per satuan", "Price per unit")}</span>
              <MoneyInput id="svc_price" name="unit_price" defaultValue={service?.unit_price ?? undefined} invalid={invalidProps(state, "svc_price")} />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-stone-700">{t("Satuan", "Unit")}</span>
              <input id="svc_unit" name="unit_label" required maxLength={20} placeholder="kg"
                defaultValue={service?.unit_label ?? (chosen?.unit ? pick(chosen.unit) : "")} className={inputClass} {...invalidProps(state, "svc_unit")} />
            </label>
          </>
        ) : (
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="block text-sm font-medium text-stone-700">{t("Ulang tiap (bulan, opsional)", "Repeat every (months, optional)")}</span>
            <input id="svc_repeat" name="repeat_months" type="number" inputMode="numeric" min={1} max={60}
              defaultValue={service?.repeat_months ?? chosen?.repeat ?? ""} placeholder={t("kosongkan kalau hanya saat perlu", "leave empty if only when needed")}
              className={inputClass} {...invalidProps(state, "svc_repeat")} />
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{kind === "upkeep" ? t("Nama tukang / vendor (opsional)", "Vendor (optional)") : t("Dikerjakan oleh (opsional)", "Done by (optional)")}</span>
          <input name="vendor_name" maxLength={80} defaultValue={service?.vendor_name ?? ""} placeholder={kind === "tenant" ? t("mis. penjaga kos", "e.g. the caretaker") : ""} className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{t("WhatsApp (opsional)", "WhatsApp (optional)")}</span>
          <input id="svc_phone" name="vendor_phone" inputMode="tel" autoComplete="off" placeholder="0812 3456 7890"
            defaultValue={service?.vendor_phone ? "0" + service.vendor_phone.slice(2) : ""} className={inputClass} {...invalidProps(state, "svc_phone")} />
        </label>
      </div>
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{errorFor(state, state.field ?? "") ?? state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-cream hover:bg-brand-hover disabled:opacity-60">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={onDone} className="min-h-11 rounded-lg bg-white px-4 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}
