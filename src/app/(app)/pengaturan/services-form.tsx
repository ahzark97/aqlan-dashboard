"use client";

import { useActionState, useState, useTransition } from "react";
import { Eye, EyeOff, Pencil, Plus, Wrench, HandPlatter } from "lucide-react";
import { useLang, useT } from "@/components/lang-provider";
import { MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ServiceIcon } from "@/components/service-look";
import { rupiahText } from "@/lib/money-client";
import { TENANT_PRESETS, UPKEEP_PRESETS, type Service, type ServiceKind } from "@/lib/services";
import { deleteService, saveService, setServiceActive, type ServiceState } from "../services-actions";
import { keepOnError } from "@/lib/submit";

const quiet = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100";

// Pengaturan → Staf & servis: the owner's own list of services. Building
// upkeep (vendor, usual price) and tenant services (price per unit).
export function ServicesForm({ services }: { services: Service[] }) {
  const t = useT();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group
        kind="upkeep"
        title={t("Servis gedung", "Building upkeep")}
        hint={t("Kuras toren, pest control, tukang listrik… Biayanya jadi pengeluaran, jadi mengurangi laba.", "Tank cleaning, pest control, electricians… Costs are expenses, so they lower profit.")}
        services={services.filter((s) => s.kind === "upkeep")}
      />
      <Group
        kind="tenant"
        title={t("Layanan untuk penghuni", "Services for tenants")}
        hint={t("Galon, gas, laundry… Ditagihkan ke penghuni, jadi pemasukan saat dibayar.", "Gallons, gas, laundry… Billed to the tenant, so it's income once paid.")}
        services={services.filter((s) => s.kind === "tenant")}
      />
    </div>
  );
}

function Group({ kind, title, hint, services }: { kind: ServiceKind; title: string; hint: string; services: Service[] }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const HeadIcon = kind === "upkeep" ? Wrench : HandPlatter;
  return (
    <section id={kind === "upkeep" ? "s-upkeep" : "s-layanan"} className="slab flex scroll-mt-6 flex-col gap-4 rounded-2xl bg-white p-5">
      <div>
        <div className="flex items-center gap-2.5">
          <span className={"inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (kind === "upkeep" ? "bg-cat-water text-cat-water-ink" : "bg-cat-online text-cat-online-ink")}>
            <HeadIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-lg">{title}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{hint}</p>
      </div>

      {services.length === 0 && !adding && (
        <p className="rounded-xl border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-600">
          {t("Belum ada. Tambah yang pertama di bawah.", "None yet. Add the first one below.")}
        </p>
      )}
      {services.length > 0 && <ul className="space-y-2.5">
        {services.map((s) => (
          <li key={s.id}>
            {editing === s.id ? <ServiceEditor kind={kind} service={s} onDone={() => setEditing(null)} /> : <Row service={s} onEdit={() => setEditing(s.id)} />}
          </li>
        ))}
      </ul>}

      {adding ? (
        <ServiceEditor kind={kind} onDone={() => setAdding(false)} />
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="key key-teal key-small mt-auto inline-flex min-h-11 items-center gap-2 self-start rounded-full px-5 text-sm font-semibold">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {kind === "upkeep" ? t("Tambah servis", "Add a service") : t("Tambah layanan", "Add a service")}
        </button>
      )}
    </section>
  );
}

function Row({ service: s, onEdit }: { service: Service; onEdit: () => void }) {
  const t = useT();
  const [pending, start] = useTransition();
  const price =
    s.kind === "tenant"
      ? `${rupiahText(s.unit_price ?? 0)} / ${s.unit_label}`
      : s.unit_price
        ? t(`biasanya ${rupiahText(s.unit_price)}`, `usually ${rupiahText(s.unit_price)}`)
        : null;
  return (
    <div className={"flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl py-2.5 pl-3 pr-1.5 ring-1 ring-stone-200 " + (s.active ? "bg-stone-50" : "bg-white opacity-60")}>
      <ServiceIcon name={s.name} kind={s.kind} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-stone-900">
          {s.name} {!s.active && <span className="text-xs font-normal text-stone-500">({t("disembunyikan", "hidden")})</span>}
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5 text-xs empty:hidden">
          {price && <span className="rounded-full bg-white px-2 py-0.5 font-semibold tabular-nums text-stone-800 ring-1 ring-stone-200">{price}</span>}
          {s.vendor_name && <span className="rounded-full bg-white px-2 py-0.5 text-stone-600 ring-1 ring-stone-200">{s.vendor_name}</span>}
        </span>
      </span>
      <span className="flex items-center">
        <button type="button" onClick={onEdit} className={quiet} aria-label={t(`Ubah ${s.name}`, `Edit ${s.name}`)}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" disabled={pending} onClick={() => start(() => setServiceActive(s.id, !s.active))} className={quiet}
          aria-label={s.active ? t(`Sembunyikan ${s.name}`, `Hide ${s.name}`) : t(`Tampilkan ${s.name}`, `Show ${s.name}`)}>
          {s.active ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
        <ConfirmDelete compact label={t(`Hapus ${s.name}`, `Delete ${s.name}`)} question={t("Hapus?", "Delete?")} onConfirm={() => deleteService(s.id)} />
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
  // Tapping a preset fills the name (and unit); "Lainnya" leaves them empty.
  const [preset, setPreset] = useState(service ? "" : "0");
  const chosen = preset === "" || preset === "custom" ? null : presets[Number(preset)];
  const [typed, setTyped] = useState<string | null>(null);
  const shownName = typed ?? service?.name ?? (chosen ? pick(chosen.name) : "");
  const formKey = service?.id ?? `new-${preset}`;
  const chip = (on: boolean) =>
    "key key-small inline-flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-sm font-semibold " +
    (on ? "key-teal key-down" : "key-plain");

  return (
    <form action={action} onSubmit={keepOnError(action)} className="space-y-4 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <input type="hidden" name="kind" value={kind} />
      {service && <input type="hidden" name="id" value={service.id} />}
      {!service && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">{t("Pilih", "Choose")}</legend>
          <div className="flex flex-wrap gap-2">
            {presets.map((p, i) => (
              <button key={i} type="button" aria-pressed={preset === String(i)} onClick={() => { setPreset(String(i)); setTyped(null); }} className={chip(preset === String(i))}>
                <ServiceIcon name={pick(p.name)} kind={kind} size="sm" />
                {pick(p.name)}
              </button>
            ))}
            <button type="button" aria-pressed={preset === "custom"} onClick={() => { setPreset("custom"); setTyped(null); }} className={chip(preset === "custom")}>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-other text-cat-other-ink" aria-hidden="true">
                <Plus className="h-4 w-4" />
              </span>
              {t("Lainnya", "Other")}
            </button>
          </div>
        </fieldset>
      )}
      <div key={formKey} className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-medium text-stone-700">{t("Nama", "Name")}</span>
          <span className="flex items-center gap-2">
            {/* The icon follows the name as it is typed. */}
            <ServiceIcon name={shownName} kind={kind} />
            <input id="svc_name" name="name" required maxLength={60} defaultValue={service?.name ?? (chosen ? pick(chosen.name) : "")}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t("mis. Servis pompa air", "e.g. Water pump service")} className={inputClass + " min-w-0 flex-1"} {...invalidProps(state, "svc_name")} />
          </span>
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
            <span className="block text-sm font-medium text-stone-700">{t("Harga biasanya (opsional)", "Usual price (optional)")}</span>
            <MoneyInput id="svc_price" name="unit_price" required={false} defaultValue={service?.unit_price ?? undefined}
              placeholder={t("terisi otomatis saat dicatat", "fills in when you record it")} invalid={invalidProps(state, "svc_price")} />
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-stone-700">{kind === "upkeep" ? t("Nama tukang (opsional)", "Handyman's name (optional)") : t("Dikerjakan oleh (opsional)", "Done by (optional)")}</span>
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
        <button type="submit" disabled={pending} className="key key-teal key-small min-h-11 rounded-full px-6 text-sm font-semibold">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={onDone} className="key key-plain key-small min-h-11 rounded-full px-5 text-sm font-semibold">
          {t("Batal", "Cancel")}
        </button>
      </div>
    </form>
  );
}
