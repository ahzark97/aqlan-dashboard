import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import {
  CONDITION_LABEL,
  CONDITION_TONE,
  EVENT_LABEL,
  SHARED_CODE,
  type Condition,
  type EventType,
} from "@/lib/facilities";
import { Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import {
  AddItem,
  CheckAll,
  ConditionPicker,
  EventForm,
  ItemPhoto,
} from "./item-forms";

export const metadata = { title: "Fasilitas kamar · Aqlan Residence" };

const GROUP: Record<number, string> = {
  1: "Tempat tidur dan lemari",
  2: "Meja dan kursi",
  3: "Listrik dan AC",
  4: "Kamar mandi",
  5: "Perlengkapan",
  6: "Jendela",
  9: "Area bersama",
};

type Item = {
  id: string;
  condition: Condition;
  purchased_on: string | null;
  purchase_cost: number | null;
  last_checked_on: string | null;
  notes: string | null;
  location_note: string | null;
  photo_path: string | null;
  type: { name: string; spec: string | null; sort_order: number };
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
  if (!shared && !/^[0-9]-[0-9]+$/.test(code)) notFound();

  const supabase = await createClient();
  let roomId: string | null = null;
  if (!shared) {
    const { data: room } = await supabase
      .from("rooms")
      .select("id")
      .eq("code", code)
      .maybeSingle();
    if (!room) notFound();
    roomId = room.id;
  }

  let query = supabase
    .from("facility_items")
    .select(
      "id, condition, purchased_on, purchase_cost, last_checked_on, notes, location_note, photo_path, type:facility_types!inner(name, spec, sort_order)",
    );
  query = roomId ? query.eq("room_id", roomId) : query.is("room_id", null);
  const [{ data: rawItems, error }, user, { data: types }] = await Promise.all([
    query,
    getCurrentUser(),
    supabase
      .from("facility_types")
      .select("id, name, per_room, sort_order")
      .order("sort_order"),
  ]);
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        Data fasilitas tidak terbaca. Muat ulang halaman.
      </p>
    );
  }
  const items = ((rawItems ?? []) as unknown as Item[]).sort(
    (a, b) =>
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

  // Group by area, using the tens of the type's sort order.
  const groups = new Map<string, Item[]>();
  for (const i of items) {
    const g = GROUP[Math.floor(i.type.sort_order / 10)] ?? "Lainnya";
    groups.set(g, [...(groups.get(g) ?? []), i]);
  }
  const isOwner = user.profile?.role === "owner";
  const today = todayJakarta();

  const issues = items.filter((i) => i.condition !== "tersedia").length;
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
        <Link
          href="/fasilitas"
          className="inline-flex min-h-11 items-center text-sm font-medium text-emerald-700 hover:underline"
        >
          ← Semua kamar
        </Link>
        <div className="mt-1 flex items-center gap-3">
          {shared ? null : <RoomBadge code={code} />}
          <div>
            <h1 className="text-2xl sm:text-3xl">
              {shared ? "Area bersama" : `Fasilitas kamar ${code}`}
            </h1>
            <p className="text-stone-600">
              Ketuk kondisi tiap barang saat mengecek. Ketuk gambar untuk
              menambah foto asli.
            </p>
          </div>
        </div>
      </div>

      <SummaryStrip
        figures={[
          {
            label: "Perlu tindakan",
            value: String(issues),
            note: `dari ${items.length} barang`,
            tone: issues ? "alert" : "plain",
          },
          {
            label: "Terakhir dicek",
            value: lastCheck ? formatDate(lastCheck) : "Belum",
            note: "Cek saat penghuni keluar dan masuk",
          },
          {
            label: "Biaya tercatat",
            value: rupiah(spent),
            note: "Perbaikan dan penggantian",
          },
        ]}
      />

      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-stone-200 sm:px-5">
          <p className="text-sm text-stone-600">
            Semua barang masih sama seperti terakhir dicek?
          </p>
          <CheckAll code={code} itemIds={ids} />
        </div>
      )}

      {items.length === 0 && (
        <Panel title="Daftar barang">
          <p className="px-4 py-4 text-sm text-stone-600">
            Belum ada barang tercatat.
          </p>
        </Panel>
      )}

      {[...groups].map(([group, list]) => (
        <section
          key={group}
          aria-labelledby={`g-${group}`}
          className="space-y-3"
        >
          <h2 id={`g-${group}`} className="px-1 text-lg">
            {group}{" "}
            <span className="text-base font-normal text-stone-500">
              {list.length}
            </span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((i) => {
              const history = events.filter((e) => e.item_id === i.id);
              const bad = i.condition !== "tersedia";
              const tone = CONDITION_TONE[i.condition];
              return (
                <li
                  key={i.id}
                  className={
                    "flex flex-col overflow-hidden rounded-2xl bg-white ring-1 " +
                    (bad ? "ring-2 ring-gold-400" : "ring-stone-200")
                  }
                >
                  <ItemPhoto
                    code={code}
                    itemId={i.id}
                    name={i.type.name}
                    photoUrl={
                      i.photo_path ? (photoUrl.get(i.photo_path) ?? null) : null
                    }
                  />
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="space-y-0.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-display text-lg font-semibold leading-tight text-stone-900">
                          {i.type.name}
                        </p>
                        {bad && (
                          <span
                            className={
                              "inline-flex shrink-0 items-center gap-1.5 pt-0.5 text-sm font-semibold " +
                              tone.text
                            }
                          >
                            <span
                              aria-hidden="true"
                              className={"h-2 w-2 rounded-full " + tone.dot}
                            />
                            {CONDITION_LABEL[i.condition]}
                          </span>
                        )}
                      </div>
                      {(i.location_note || i.notes || i.type.spec) && (
                        <p className="text-sm text-stone-600">
                          {[i.location_note, i.notes ?? i.type.spec]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                      <p className="text-xs text-stone-500">
                        {i.last_checked_on
                          ? `Dicek ${formatDate(i.last_checked_on)}`
                          : "Belum pernah dicek"}
                        {i.purchased_on &&
                          `. Dibeli ${formatDate(i.purchased_on)}`}
                        {i.purchase_cost
                          ? ` (${rupiah(Number(i.purchase_cost))})`
                          : ""}
                      </p>
                    </div>
                    <ConditionPicker
                      code={code}
                      itemId={i.id}
                      current={i.condition}
                      name={i.type.name}
                    />
                    <div className="mt-auto space-y-3">
                      <EventForm code={code} itemId={i.id} today={today} />
                      {history.length > 0 && (
                        <details className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-sm font-semibold text-stone-700">
                            <span
                              aria-hidden="true"
                              className="mr-2 inline-block transition group-open:rotate-90"
                            >
                              ›
                            </span>
                            Riwayat ({history.length})
                          </summary>
                          <ul className="space-y-2 px-3 pb-3">
                            {history.map((e) => (
                              <li
                                key={e.id}
                                className="flex flex-wrap justify-between gap-x-3 text-sm"
                              >
                                <span className="text-stone-800">
                                  {formatDate(e.event_date)},{" "}
                                  {EVENT_LABEL[e.event_type]}
                                  {e.condition_after &&
                                    `: ${CONDITION_LABEL[e.condition_after]}`}
                                  {e.notes && ` (${e.notes})`}
                                </span>
                                {Number(e.cost) > 0 && (
                                  <span className="font-semibold tabular-nums text-stone-900">
                                    {rupiah(Number(e.cost))}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {isOwner && (
        <AddItem
          code={code}
          shared={shared}
          types={(types ?? [])
            .filter((t) => t.per_room !== shared)
            .map((t) => ({ id: t.id, name: t.name }))}
        />
      )}
    </div>
  );
}
