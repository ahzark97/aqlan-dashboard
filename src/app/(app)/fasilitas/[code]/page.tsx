import { named } from "@/lib/i18n-shared";
import { getT, titled } from "@/lib/i18n";
import { ChevronDown, ChevronRight } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { NeedsPlanPage } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { bodyOf, loadTemplates } from "@/lib/templates";
import { formatDate, rupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import {
  conditionLabel,
  CONDITION_TONE,
  eventLabel,
  SHARED_CODE,
  AC_NAME,
  METER_NAME,
  addMonths,
  lastService,
  technicianText,
  type Condition,
  type EventType,
  missingItems,
  groupOf,
  isOwnItem,
  itemAnchor,
} from "@/lib/facilities";
import { Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import {
  AddItem,
  CheckAll,
  ConditionPicker,
  DeleteItem,
  EventForm,
  ItemPhoto,
  MeterNumber,
  QuantityStepper,
} from "./item-forms";
import { FacilityArt, FacilityPhoto, facilityPhoto } from "@/components/facility-art";
import { BlurredAmount } from "@/components/money-blur";
import { waLink } from "@/lib/invoices";
import { isRoomCode } from "@/lib/rooms";

export const generateMetadata = () => titled("Fasilitas kamar", "Room facilities");

type Item = {
  id: string;
  facility_type_id: string;
  condition: Condition;
  quantity: number;
  purchased_on: string | null;
  purchase_cost: number | null;
  last_checked_on: string | null;
  notes: string | null;
  location_note: string | null;
  photo_path: string | null;
  type: { name: string; name_en: string | null; spec: string | null; spec_en: string | null; sort_order: number };
};
type Event = {
  id: string;
  item_id: string;
  event_type: EventType;
  event_date: string;
  cost: number;
  condition_after: Condition | null;
  notes: string | null;
};

export default async function RoomFacilitiesPage({
  params,
}: PageProps<"/fasilitas/[code]">) {
  const { code } = await params;
  const shared = code === SHARED_CODE;
  if (!shared && !isRoomCode(code)) notFound();

  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage title={["Fasilitas", "Facilities"]} />;
  const supabase = await createClient();
  const { t: tr, lang } = await getT();
  let roomId: string | null = null;
  let meterNo: string | null = null;
  if (!shared) {
    const { data: room } = await supabase
      .from("rooms")
      .select("id, electricity_meter_no")
      .eq("code", code)
      .maybeSingle();
    if (!room) notFound();
    roomId = room.id;
    meterNo = room.electricity_meter_no;
  }
  const { data: settings } = await supabase
    .from("property_settings")
    .select("property_name, ac_service_months, ac_technician_name, ac_technician_phone")
    .maybeSingle();
  const serviceMonths = settings?.ac_service_months ?? 6;
  const techBody = bodyOf("teknisi", await loadTemplates(supabase));

  let query = supabase
    .from("facility_items")
    .select(
      "id, facility_type_id, condition, quantity, purchased_on, purchase_cost, last_checked_on, notes, location_note, photo_path, type:facility_types!inner(name, name_en, spec, spec_en, sort_order)",
    );
  query = roomId ? query.eq("room_id", roomId) : query.is("room_id", null);
  const [{ data: rawItems, error }, user, { data: types }, { data: everyItem }] = await Promise.all([
    query,
    getCurrentUser(),
    supabase
      .from("facility_types")
      .select("id, name, name_en, per_room, sort_order")
      .order("sort_order"),
    supabase.from("facility_items").select("facility_type_id, room_id"),
  ]);
  // How many rooms have each kind of item, for "delete in all rooms".
  const roomsWith = new Map<string, Set<string>>();
  const inUse = new Set((everyItem ?? []).map((x) => x.facility_type_id));
  for (const x of everyItem ?? []) if (x.room_id) roomsWith.set(x.facility_type_id, (roomsWith.get(x.facility_type_id) ?? new Set<string>()).add(x.room_id));
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {tr("Data fasilitas tidak terbaca. Muat ulang halaman.", "Facility data can't be read. Reload the page.")}
      </p>
    );
  }
  const items = ((rawItems ?? []) as unknown as Item[]).sort(
    (a, b) =>
      groupOf(a.type.name).order - groupOf(b.type.name).order ||
      a.type.sort_order - b.type.sort_order ||
      a.type.name.localeCompare(b.type.name),
  );
  const ids = items.map((i) => i.id);
  const { data: rawEvents } = ids.length
    ? await supabase
        .from("facility_events")
        .select(
          "id, item_id, event_type, event_date, cost, condition_after, notes",
        )
        .in("item_id", ids)
        .order("event_date", { ascending: false })
        .order("created_at", { ascending: false })
    : { data: [] };
  const events = (rawEvents ?? []) as Event[];
  const paths = items
    .map((i) => i.photo_path)
    .filter((p): p is string => Boolean(p));
  const { data: signed } = paths.length
    ? await supabase.storage
        .from("facility-photos")
        .createSignedUrls(paths, 300)
    : { data: [] };
  const photoUrl = new Map(
    (signed ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]),
  );

  const groups = new Map<string, Item[]>();
  for (const i of items) {
    const part = groupOf(i.type.name);
    const g = tr(part.id, part.en);
    groups.set(g, [...(groups.get(g) ?? []), i]);
  }
  // Two columns that each close up under one another: the next part goes to the
  // shorter one, so there are no gaps. On a phone they are one list, in order.
  const columns: { order: number; group: string; list: Item[] }[][] = [[], []];
  const tall = [0, 0];
  [...groups].forEach(([group, list], order) => {
    const to = tall[0] <= tall[1] ? 0 : 1;
    columns[to].push({ order, group, list });
    tall[to] += list.length + 1;
  });
  const isOwner = user.profile?.role === "owner";
  const money = user.profile?.finance === true;
  const today = todayJakarta();

  const broken = items.filter((i) => i.condition !== "tersedia");
  const issues = broken.length;
  const lastCheck = items.reduce<string | null>(
    (m, i) =>
      i.last_checked_on && (!m || i.last_checked_on > m)
        ? i.last_checked_on
        : m,
    null,
  );
  const spent = events.reduce((s, e) => s + Number(e.cost), 0);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/fasilitas">{tr("Semua kamar", "All rooms")}</BackLink>
        <div className="mt-1 flex items-center gap-3">
          {shared ? null : <RoomBadge code={code} />}
          <div>
            <h1 className="text-3xl sm:text-4xl">
              {shared ? tr("Area bersama", "Shared area") : tr(`Fasilitas kamar ${code}`, `Room ${code} facilities`)}
            </h1>
            <p className="text-stone-600">
              {tr(
                "Ketuk barang untuk mengubah kondisi, jumlah, atau fotonya.",
                "Tap an item to change its condition, quantity or photo.",
              )}
            </p>
          </div>
        </div>
      </div>

      <SummaryStrip
        figures={[
          {
            label: tr("Perlu tindakan", "Needs action"),
            value: String(issues),
            note: tr(`dari ${items.length} barang`, `of ${items.length} items`),
            tone: issues ? "alert" : "plain",
            href: broken[0] && `/fasilitas/${code}#${itemAnchor(broken[0])}`,
          },
          {
            label: tr("Terakhir dicek", "Last checked"),
            value: lastCheck ? formatDate(lastCheck, lang) : tr("Belum", "Never"),
            note: tr("Cek saat penghuni keluar dan masuk", "Check when tenants move out and in"),
          },
          {
            label: tr("Biaya tercatat", "Recorded costs"),
            value: money ? rupiah(spent) : <BlurredAmount />,
            note: tr("Perbaikan dan penggantian", "Repairs and replacements"),
          },
        ]}
      />

      {items.length > 0 && (
        <div className="slab flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 sm:px-5">
          <p className="text-sm text-stone-600">
            {tr("Semua barang masih sama seperti terakhir dicek?", "Is everything the same as at the last check?")}
          </p>
          <CheckAll code={code} itemIds={ids} />
        </div>
      )}

      {isOwner && (
        <AddItem
          code={code}
          shared={shared}
          types={(types ?? [])
            .filter((t) => inUse.has(t.id) || !isOwnItem(t))
            .map((t) => ({ id: t.id as string, key: t.name as string, name: named(t.name, t.name_en, lang) }))
            .concat(missingItems((types ?? []).map((t) => t.name)).map((c) => ({ id: "common:" + c.name, key: c.name, name: named(c.name, c.en, lang) })))
            .map(({ id, key, name }) => ({ id, name, group: tr(groupOf(key).id, groupOf(key).en), order: groupOf(key).order }))
            .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))}
        />
      )}

      {items.length === 0 && (
        <Panel title={tr("Daftar barang", "Items")}>
          <p className="px-4 py-4 text-sm text-stone-600">
            {tr("Belum ada barang tercatat.", "No items recorded yet.")}
          </p>
        </Panel>
      )}

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
      {columns.map((column, c) => (
      <div key={c} className="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-5">
      {column.map(({ order, group, list }) => (
        <section
          key={group}
          aria-labelledby={`g-${group}`}
          style={{ order }}
          className="space-y-2"
        >
          <h2 id={`g-${group}`} className="px-1 text-lg">
            {group}{" "}
            <span className="text-base font-normal text-stone-500">
              {list.length}
            </span>
          </h2>
          <ul className="slab divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white">
            {list.map((i) => {
              const history = events.filter((e) => e.item_id === i.id);
              const bad = i.condition !== "tersedia";
              const tone = CONDITION_TONE[i.condition];
              const name = named(i.type.name, i.type.name_en, lang);
              const photo = i.photo_path ? (photoUrl.get(i.photo_path) ?? null) : null;
              const isMeter = i.type.name === METER_NAME;
              const isAc = i.type.name === AC_NAME;
              const served = isAc ? lastService(history, i.purchased_on) : null;
              const acDue = isAc && (!served || addMonths(served, serviceMonths) <= today);
              return (
                <li key={i.id}>
                  {/* One short row; everything you can change waits behind a tap. */}
                  <details
                    id={itemAnchor(i)}
                    className={"jump-target group/item scroll-mt-6 " + (bad ? "bg-gold-50" : "")}
                  >
                    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-3 py-2.5 hover:bg-stone-50 sm:px-4">
                      <span
                        aria-hidden="true"
                        className={
                          "flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl text-emerald-800 ring-1 ring-stone-200 " +
                          (!photo && facilityPhoto(i.type.name) ? "bg-photo" : "bg-tile")
                        }
                      >
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- signed URL
                          <img src={photo} alt="" className="h-full w-full object-cover" />
                        ) : facilityPhoto(i.type.name) ? (
                          <FacilityPhoto name={i.type.name} className="h-full w-full object-cover" />
                        ) : (
                          <FacilityArt name={i.type.name} className="h-9 w-9" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-tight text-stone-900">
                          {name}
                          {i.quantity > 1 && <span className="ml-1.5 font-semibold text-emerald-700">×{i.quantity}</span>}
                        </span>
                        <span className={"block text-xs " + (acDue ? "font-semibold text-gold-700" : "text-stone-500")}>
                          {acDue
                            ? tr("Waktunya servis", "Service due")
                            : isMeter && !shared
                              ? (meterNo?.replace(/(\d{4})(?=\d)/g, "$1 ") ?? tr("Nomor belum diisi", "Number not filled in"))
                              : i.last_checked_on
                                ? `${tr("Dicek", "Checked")} ${formatDate(i.last_checked_on, lang)}`
                                : tr("Belum pernah dicek", "Never checked")}
                        </span>
                      </span>
                      <span className={"inline-flex shrink-0 items-center gap-1.5 text-sm " + (bad ? "font-semibold " + tone.text : "text-stone-600")}>
                        <span aria-hidden="true" className={"h-2 w-2 rounded-full " + tone.dot} />
                        {conditionLabel(i.condition, lang)}
                      </span>
                      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-400 transition-transform group-open/item:rotate-180" />
                    </summary>
                    <div className="space-y-3 border-t border-stone-100 bg-white p-3 sm:p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-24 shrink-0 overflow-hidden rounded-xl sm:w-40">
                          <ItemPhoto code={code} itemId={i.id} name={i.type.name} label={name} photoUrl={photo} />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          {(i.location_note || i.notes || i.type.spec) && (
                            <p className="text-sm text-stone-700">
                              {[i.location_note, i.notes ?? named(i.type.spec ?? "", i.type.spec_en, lang)].filter(Boolean).join(", ")}
                            </p>
                          )}
                          <p className="text-xs text-stone-500">
                            {i.last_checked_on
                              ? `${tr("Dicek", "Checked")} ${formatDate(i.last_checked_on, lang)}`
                              : tr("Belum pernah dicek", "Never checked")}
                            {i.purchased_on && `. ${tr("Dibeli", "Bought")} ${formatDate(i.purchased_on, lang)}`}
                            {money && i.purchase_cost ? ` (${rupiah(Number(i.purchase_cost))})` : ""}
                          </p>
                        </div>
                      </div>
                    <ConditionPicker
                      code={code}
                      itemId={i.id}
                      current={i.condition}
                      name={name}
                    />
                    {!isMeter && !isAc && (
                      <QuantityStepper code={code} itemId={i.id} quantity={i.quantity} name={name} />
                    )}
                    {isMeter && !shared && (
                      <MeterNumber code={code} number={meterNo} canEdit={isOwner} />
                    )}
                    {isAc && (
                      <AcService
                        last={served}
                        months={serviceMonths}
                        today={today}
                        lang={lang}
                        technician={
                          settings?.ac_technician_phone
                            ? {
                                name: settings.ac_technician_name,
                                link: waLink(
                                  technicianText(settings.property_name ?? "kos", [shared ? "area bersama" : `kamar ${code}`], techBody),
                                  settings.ac_technician_phone,
                                ),
                              }
                            : null
                        }
                      />
                    )}
                    <div className="space-y-3">
                      {isOwner && (
                        <EventForm code={code} itemId={i.id} today={today} service={isAc} />
                      )}
                      {history.length > 0 && (
                        <details className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-sm font-semibold text-stone-700">
                            <ChevronRight aria-hidden="true" className="mr-1.5 h-4 w-4 text-stone-500 transition-transform group-open:rotate-90" />
                            {tr("Riwayat", "History")} ({history.length})
                          </summary>
                          <ul className="space-y-2 px-3 pb-3">
                            {history.map((e) => (
                              <li
                                key={e.id}
                                className="flex flex-wrap justify-between gap-x-3 text-sm"
                              >
                                <span className="text-stone-800">
                                  {formatDate(e.event_date, lang)},{" "}
                                  {eventLabel(e.event_type, lang)}
                                  {e.condition_after &&
                                    `: ${conditionLabel(e.condition_after, lang)}`}
                                  {e.notes && ` (${e.notes})`}
                                </span>
                                {Number(e.cost) > 0 && (
                                  <span className="font-semibold tabular-nums text-stone-900">
                                    {money ? rupiah(Number(e.cost)) : <BlurredAmount sample="Rp000.000" />}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {isOwner && (
                        <DeleteItem code={code} itemId={i.id} name={name} rooms={roomsWith.get(i.facility_type_id)?.size ?? 0} shared={shared} />
                      )}
                    </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      </div>
      ))}
      </div>
    </div>
  );
}

// The AC's service rhythm: last service, the next one due, and a WhatsApp
// button to the technician (set in Pengaturan).
function AcService({
  last,
  months,
  today,
  lang,
  technician,
}: {
  last: string | null;
  months: number;
  today: string;
  lang: "id" | "en";
  technician: { name: string | null; link: string } | null;
}) {
  const t = (id: string, en: string) => (lang === "en" ? en : id);
  const next = last ? addMonths(last, months) : null;
  const due = !next || next <= today;
  return (
    <div className={"space-y-2 rounded-xl p-3 ring-1 " + (due ? "bg-gold-50 ring-gold-300" : "bg-stone-50 ring-stone-200")}>
      <p className="text-sm text-stone-800">
        {last
          ? t(`Servis terakhir ${formatDate(last, lang)}.`, `Last service ${formatDate(last, lang)}.`)
          : t("Belum ada catatan servis.", "No service recorded yet.")}{" "}
        <span className={"font-semibold " + (due ? "text-gold-700" : "text-stone-900")}>
          {next
            ? due
              ? t(`Waktunya servis (sejak ${formatDate(next, lang)}).`, `Service due (since ${formatDate(next, lang)}).`)
              : t(`Servis berikutnya ${formatDate(next, lang)}.`, `Next service ${formatDate(next, lang)}.`)
            : t(`Servis tiap ${months} bulan.`, `Service every ${months} months.`)}
        </span>
      </p>
      {technician ? (
        <a
          href={technician.link}
          target="_blank"
          rel="noopener noreferrer"
          className="key key-green key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
        >
          {t("Hubungi teknisi", "Contact technician")}
          {technician.name ? ` (${technician.name})` : ""}
        </a>
      ) : (
        <p className="text-xs text-stone-600">
          {t("Isi kontak teknisi AC di Pengaturan untuk tombol WhatsApp.", "Add the AC technician's contact in Settings for a WhatsApp button.")}
        </p>
      )}
    </div>
  );
}
