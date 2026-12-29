import { AddItem } from "./[code]/item-forms";
import { pickableTypes } from "./item-types";
import { Wind, Wifi, Zap } from "lucide-react";
import { isHouse } from "@/lib/house";
import { named } from "@/lib/i18n-shared";
import { getT, titled } from "@/lib/i18n";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { bodyOf, loadTemplates } from "@/lib/templates";
import { ImportLink } from "@/components/import-link";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Fold, Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { FacilityArt, FacilityPhoto, facilityPhoto } from "@/components/facility-art";
import { AC_NAME, itemAnchor, addMonths, conditionLabel, CONDITION_TONE, lastService, SHARED_CODE, technicianText, type Condition, type EventType } from "@/lib/facilities";
import { sources, getCurrentUser, isOwner, manages, seesMoney } from "@/lib/auth";
import { NeedsPlanPage } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { BlurredAmount } from "@/components/money-blur";
import { CopyButton } from "@/components/copy-button";
import { MeterNumber } from "./[code]/item-forms";
import { todayJakarta, waLink } from "@/lib/invoices";
import { Gable } from "@/components/house";
import { ServiceAll } from "./ac-service";
import { UpkeepPanel } from "./upkeep";
import { loadSecrets } from "../pesan/load-secrets";
import { SecretsForm } from "../pesan/secrets-form";

export const generateMetadata = () => titled("Fasilitas & Inventaris", "Facilities & Inventory");

type Row = {
  id: string;
  condition: Condition;
  last_checked_on: string | null;
  location_note: string | null;
  notes: string | null;
  photo_path: string | null;
  type: { name: string; name_en: string | null };
  room: { code: string } | null;
};

const YEAR = new Intl.DateTimeFormat("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" });

export default async function FacilitiesPage() {
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage page="fac" />;
  const supabase = await createClient();
  const [{ t, lang }, strict, owner, money] = await Promise.all([getT(), isOwner(), manages(), seesMoney()]);
  const src = await sources();
  const yearStart = `${YEAR.format(new Date())}-01-01`;
  const [{ data, error }, { data: rooms }, { data: costs }, { data: acRaw }, { data: settings }, { data: buildingMeters }, templates, { data: types }, { data: used }, { data: living }, keys] = await Promise.all([
    supabase
      .from("facility_items")
      .select("id, condition, last_checked_on, location_note, notes, photo_path, type:facility_types!inner(name, name_en), room:rooms(code)"),
    supabase.from("rooms").select("code, electricity_meter_no").order("code"),
    supabase.from("facility_events").select("cost").gte("event_date", yearStart).gt("cost", 0),
    // Every AC with its service-type events, for the service panel.
    supabase
      .from("facility_items")
      .select("id, purchased_on, room:rooms(code), type:facility_types!inner(name), events:facility_events(event_type, event_date)")
      .eq("type.name", AC_NAME),
    supabase.from(src.kos).select("property_name, ac_service_months, ac_technician_name, ac_technician_phone").maybeSingle(),
    supabase.from("building_meters").select("id, label, meter_no").order("sort_order"),
    loadTemplates(supabase, src.kos),
    supabase.from("facility_types").select("id, name, name_en, sort_order").order("sort_order"),
    supabase.from("facility_items").select("facility_type_id"),
    supabase.from(src.stays).select("room_id").eq("status", "active"),
    strict ? loadSecrets(supabase) : null,
  ]);
  const techBody = bodyOf("teknisi", templates);
  const today = todayJakarta();
  const months = settings?.ac_service_months ?? 6;
  const acs = ((acRaw ?? []) as unknown as {
    id: string;
    purchased_on: string | null;
    room: { code: string } | null;
    events: { event_type: EventType; event_date: string }[];
  }[])
    .map((a) => {
      const last = lastService(a.events ?? [], a.purchased_on);
      const next = last ? addMonths(last, months) : null;
      return { id: a.id, place: a.room?.code ?? SHARED_CODE, last, next, due: !next || next <= today };
    })
    .sort((a, b) => Number(b.due) - Number(a.due) || (a.next ?? "").localeCompare(b.next ?? "") || a.place.localeCompare(b.place));
  const dueAcs = acs.filter((a) => a.due);
  const techLink =
    settings?.ac_technician_phone && dueAcs.length
      ? waLink(
          technicianText(
            settings.property_name ?? "kos",
            dueAcs.map((a) => (a.place === SHARED_CODE ? "area bersama" : `kamar ${a.place}`)),
            techBody,
          ),
          settings.ac_technician_phone,
        )
      : null;
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Data fasilitas tidak terbaca. Muat ulang halaman.", "Facility data can't be read. Reload the page.")}</p>;
  }
  const items = (data ?? []) as unknown as Row[];
  const issues = items.filter((i) => i.condition !== "tersedia");
  const issuePaths = issues.map((i) => i.photo_path).filter((p): p is string => Boolean(p));
  const { data: signed } = issuePaths.length
    ? await supabase.storage.from("facility-photos").createSignedUrls(issuePaths, 300)
    : { data: [] };
  const photoUrl = new Map((signed ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  const spent = (costs ?? []).reduce((s, c) => s + Number(c.cost), 0);

  // Per room: count of items, issues, and the oldest "last checked" date.
  // A kontrakan has no shared area; what was noted there before still shows.
  const house = await isHouse();
  const shared = !house || items.some((i) => !i.room);
  const groups = [...(rooms ?? []).map((r) => r.code), ...(shared ? [SHARED_CODE] : [])].map((code) => {
    const list = items.filter((i) => (i.room?.code ?? SHARED_CODE) === code);
    const unchecked = list.some((i) => !i.last_checked_on);
    const oldest = list.reduce<string | null>((m, i) => (i.last_checked_on && (!m || i.last_checked_on < m) ? i.last_checked_on : m), null);
    return { code, total: list.length, issues: list.filter((i) => i.condition !== "tersedia").length, checked: unchecked ? null : oldest };
  });
  const meters = (rooms ?? []).filter((r) => r.electricity_meter_no).length + (buildingMeters ?? []).filter((m) => m.meter_no).length;
  const meterPlaces = (rooms ?? []).length + (buildingMeters ?? []).length;
  const neverChecked = groups.filter((g) => g.total > 0 && !g.checked).length;

  return (
    <div className="space-y-8">
      <PageHeader pic="repairs"
        title={t("Fasilitas & Inventaris", "Facilities & Inventory")}
        subtitle={shared ? t("Barang di tiap kamar dan area bersama, kondisinya, dan biaya perbaikan.", "Items in each room and shared area, their condition, and repair costs.") : t("Barang di tiap kamar, kondisinya, dan biaya perbaikan.", "Items in each room, their condition, and repair costs.")}
      ><ImportLink kind="items" /></PageHeader>

      <SummaryStrip
        figures={[
          {
            label: t("Perlu tindakan", "Needs action"),
            value: String(issues.length),
            note: issues.length
              ? t("Barang rusak atau perlu diperbaiki", "Items broken or needing repair")
              : t("Semua barang dalam kondisi baik", "Every item is in good condition"),
            tone: issues.length ? "alert" : "plain",
            href: issues.length ? "/fasilitas#issues" : undefined,
          },
          {
            label: t("Belum pernah dicek", "Never checked"),
            value: t(`${neverChecked} lokasi`, `${neverChecked} place${neverChecked === 1 ? "" : "s"}`),
            note: t("Cek saat penghuni keluar dan masuk", "Check when tenants move out and in"),
            href: neverChecked ? "/fasilitas#rooms" : undefined,
          },
          {
            label: `${t("Biaya", "Costs")} ${YEAR.format(new Date())}`,
            value: money ? rupiah(spent) : <BlurredAmount />,
            note: t("Perbaikan dan penggantian", "Repairs and replacements"),
          },
        ]}
      />

      {issues.length > 0 && (
        <Panel title={t("Perlu tindakan", "Needs action")} id="issues">
          <ul className="divide-y divide-stone-100">
            {issues.map((i) => {
              const code = i.room?.code ?? SHARED_CODE;
              const tone = CONDITION_TONE[i.condition];
              return (
                <li key={i.id}>
                  <Link href={`/fasilitas/${code}#${itemAnchor(i)}`} className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                    <span
                      className={
                        "flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl text-emerald-800 ring-1 ring-stone-200 " +
                        (!i.photo_path && facilityPhoto(i.type.name) ? "bg-photo" : "bg-tile")
                      }
                    >
                      {i.photo_path && photoUrl.get(i.photo_path) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed URL
                        <img src={photoUrl.get(i.photo_path) ?? undefined} alt={`${t("Foto", "Photo of")} ${named(i.type.name, i.type.name_en, lang)}`} className="h-full w-full object-cover" />
                      ) : (
                        (facilityPhoto(i.type.name) ? (
                          <FacilityPhoto name={i.type.name} className="h-full w-full object-cover" />
                        ) : (
                          <FacilityArt name={i.type.name} className="h-11 w-11" />
                        ))
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-stone-900">{named(i.type.name, i.type.name_en, lang)}</span>
                      <span className="block truncate text-sm text-stone-600">
                        {i.room ? `${t("Kamar", "Room")} ${i.room.code}` : i.location_note ?? t("Area bersama", "Shared area")}
                        {i.notes && `, ${i.notes}`}
                      </span>
                    </span>
                    <span className={"inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold " + tone.text}>
                      <span aria-hidden="true" className={"h-2 w-2 rounded-full " + tone.dot} />
                      {conditionLabel(i.condition, lang)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {owner && (rooms ?? []).length > 1 && (
        <AddItem code={null} shared={false} rooms={{ all: rooms!.length, occupied: new Set((living ?? []).map((x) => x.room_id)).size }}
          types={pickableTypes((types ?? []) as { id: string; name: string; name_en: string | null; sort_order: number }[], new Set((used ?? []).map((x) => x.facility_type_id as string)), t, lang)} />
      )}

      {/* The page's main job: pick a place, then check it or report a problem. */}
      <Panel title={t("Pilih kamar untuk cek atau lapor", "Pick a room to check or report")} id="rooms">
        {(rooms ?? []).length === 0 ? (
          <EmptyState pic="rooms" action={strict ? { href: "/setup", label: t("Atur kamar", "Set up rooms") } : undefined}>
            {t("Belum ada kamar.", "No rooms yet.")}
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4 sm:p-4 lg:grid-cols-6">
            {groups.map((g) => (
              <li key={g.code} className="flex flex-col">
                {house && g.code !== SHARED_CODE && <Gable />}
                <Link
                  href={`/fasilitas/${g.code}`}
                  className={"flex flex-1 flex-col rounded-xl px-3 py-2.5 ring-1 hover:bg-stone-50 " + (house ? "rounded-t-none! " : "") + (g.issues > 0 ? "bg-red-50 ring-red-200" : "bg-white ring-stone-200")}
                >
                  <span className="font-display text-base font-semibold text-stone-900">{g.code === SHARED_CODE ? t("Bersama", "Shared") : g.code}</span>
                  <span className={"text-xs leading-snug " + (g.issues > 0 ? "font-semibold text-red-700" : "text-stone-600")}>
                    {g.issues > 0
                      ? t(`${g.issues} masalah`, `${g.issues} issue${g.issues === 1 ? "" : "s"}`)
                      : g.total === 0
                        ? t("Belum ada barang", "No items yet")
                        : g.checked
                          ? `${t("Dicek", "Checked")} ${formatDate(g.checked, lang).replace(/ \d{4}$/, "")}`
                          : t("Belum dicek", "Not checked")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="space-y-3">
      <Fold
        Icon={Wind}
        tone="bg-cat-water text-cat-water-ink"
        title={t("Servis AC", "AC service")}
        id="ac"
        note={dueAcs.length ? t(`${dueAcs.length} perlu servis`, `${dueAcs.length} due`) : t("Aman", "None due")}
        alert={dueAcs.length > 0}
      >
        <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-600 sm:px-5">
          {t(`Servis tiap ${months} bulan.`, `Service every ${months} months.`)}{" "}
          {dueAcs.length
            ? t(`${dueAcs.length} AC sudah waktunya diservis.`, `${dueAcs.length} AC unit${dueAcs.length === 1 ? " is" : "s are"} due.`)
            : t("Tidak ada yang jatuh tempo.", "None are due.")}
          {!settings?.ac_technician_phone &&
            t(" Isi kontak teknisi di Pengaturan untuk tombol WhatsApp.", " Add the technician's contact in Settings for a WhatsApp button.")}
        </p>
        {(techLink || (owner && acs.length > 0)) && (
          <div className="flex flex-wrap gap-2 px-3 pt-3 sm:px-4 sm:pt-4">
            {owner && acs.length > 0 && <ServiceAll acs={acs} today={today} />}
            {techLink && <a href={techLink} target="_blank" rel="noopener noreferrer" className="key key-green key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">
              {t("Hubungi teknisi", "Contact technician")}
            </a>}
          </div>
        )}
        {/* Compact tiles: 13 rooms fit on one phone screen. */}
        <ul className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4 sm:p-4 lg:grid-cols-6">
          {acs.map((a) => (
            <li key={a.id}>
              <Link
                href={`/fasilitas/${a.place}`}
                className={
                  "flex h-full flex-col rounded-xl px-3 py-2 ring-1 hover:bg-stone-50 " +
                  (a.due ? "bg-gold-50 ring-gold-300" : "bg-white ring-stone-200")
                }
              >
                <span className="font-display text-base font-semibold text-stone-900">
                  {a.place === SHARED_CODE ? t("Bersama", "Shared") : a.place}
                </span>
                <span className={"text-xs leading-snug " + (a.due ? "font-semibold text-gold-700" : "text-stone-600")}>
                  {a.due
                    ? a.next
                      ? t("Jatuh tempo", "Due")
                      : t("Belum tercatat", "Not recorded")
                    : formatDate(a.next!, lang).replace(/ \d{4}$/, "")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Fold>

      <UpkeepPanel owner={strict} today={today} rooms={(rooms ?? []).map((r) => r.code)} />

      {keys && (
        <Fold Icon={Wifi} tone="bg-cat-net text-cat-net-ink" title={t("WiFi, kode gerbang, dan grup", "WiFi, gate code and group")} id="wifi"
          note={keys.wifiName || keys.more?.length ? (keys.gateCode ? t("Terisi", "Filled in") : t("Kode gerbang kosong", "No gate code yet")) : keys.gateCode ? t("WiFi kosong", "No WiFi yet") : t("Belum diisi", "Not filled in")}>
          <SecretsForm {...keys} />
        </Fold>
      )}

      <Fold Icon={Zap} tone="bg-cat-power text-cat-power-ink" title={t("Token listrik", "Electricity tokens")} id="token" note={t(`${meters} dari ${meterPlaces} terisi`, `${meters} of ${meterPlaces} filled in`)}>
        <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-600 sm:px-5">
          {t(
            "Salin nomor meter untuk beli token (mis. di Shopee) saat meteran mulai berbunyi. Ubah nomornya di halaman kamar.",
            "Copy the meter number to buy a token (e.g. in Shopee) when the meter starts beeping. Change it on the room's page.",
          )}
        </p>
        {(buildingMeters ?? []).length > 0 && (
          <div className="grid gap-3 border-b border-stone-100 p-3 sm:grid-cols-2 sm:p-4">
            {(buildingMeters ?? []).map((m) => (
              <MeterNumber key={m.id} code="bangunan" buildingMeterId={m.id} label={m.label} number={m.meter_no} canEdit={owner} />
            ))}
          </div>
        )}
        <ul className="grid divide-y divide-stone-100 sm:divide-y-0 lg:grid-cols-2">
          {(rooms ?? []).map((r) => (
            <li key={r.code} className="flex min-h-14 items-center gap-3 px-4 py-2 sm:border-b sm:border-stone-100 sm:px-5">
              <RoomBadge code={r.code} />
              <span className="min-w-0 flex-1">
                {r.electricity_meter_no ? (
                  <span className="block truncate font-display font-semibold tracking-wide tabular-nums text-stone-900">
                    {r.electricity_meter_no.replace(/(\d{4})(?=\d)/g, "$1 ")}
                  </span>
                ) : (
                  <Link href={`/fasilitas/${r.code}#meter`} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">
                    {t("Belum diisi", "Not filled in")}
                  </Link>
                )}
              </span>
              {r.electricity_meter_no && (
                <CopyButton
                  text={r.electricity_meter_no}
                  label={t("Salin", "Copy")}
                  className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold"
                />
              )}
            </li>
          ))}
        </ul>
      </Fold>
      </div>
    </div>
  );
}
