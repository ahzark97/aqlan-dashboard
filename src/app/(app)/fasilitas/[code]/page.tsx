import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import { CONDITION_LABEL, EVENT_LABEL, SHARED_CODE, type Condition, type EventType } from "@/lib/facilities";
import { Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { AddItem, CheckAll, ConditionPicker, EventForm } from "./item-forms";

export const metadata = { title: "Fasilitas kamar · Aqlan Residence" };

type Item = {
  id: string;
  condition: Condition;
  purchased_on: string | null;
  purchase_cost: number | null;
  last_checked_on: string | null;
  notes: string | null;
  location_note: string | null;
  type: { name: string; spec: string | null; sort_order: number };
};
type Event = { id: string; item_id: string; event_type: EventType; event_date: string; cost: number; condition_after: Condition | null; notes: string | null };

export default async function RoomFacilitiesPage({ params }: PageProps<"/fasilitas/[code]">) {
  const { code } = await params;
  const shared = code === SHARED_CODE;
  if (!shared && !/^[0-9]-[0-9]+$/.test(code)) notFound();

  const supabase = await createClient();
  let roomId: string | null = null;
  if (!shared) {
    const { data: room } = await supabase.from("rooms").select("id").eq("code", code).maybeSingle();
    if (!room) notFound();
    roomId = room.id;
  }

  let query = supabase
    .from("facility_items")
    .select("id, condition, purchased_on, purchase_cost, last_checked_on, notes, location_note, type:facility_types!inner(name, spec, sort_order)");
  query = roomId ? query.eq("room_id", roomId) : query.is("room_id", null);
  const [{ data: rawItems, error }, user, { data: types }] = await Promise.all([
    query,
    getCurrentUser(),
    supabase.from("facility_types").select("id, name, per_room, sort_order").order("sort_order"),
  ]);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Data fasilitas tidak terbaca. Muat ulang halaman.</p>;
  }
  const items = ((rawItems ?? []) as unknown as Item[]).sort((a, b) => a.type.sort_order - b.type.sort_order || a.type.name.localeCompare(b.type.name));
  const ids = items.map((i) => i.id);
  const { data: rawEvents } = ids.length
    ? await supabase
        .from("facility_events")
        .select("id, item_id, event_type, event_date, cost, condition_after, notes")
        .in("item_id", ids)
        .order("event_date", { ascending: false })
        .order("created_at", { ascending: false })
    : { data: [] };
  const events = (rawEvents ?? []) as Event[];
  const isOwner = user.profile?.role === "owner";
  const today = todayJakarta();

  const issues = items.filter((i) => i.condition !== "tersedia").length;
  const lastCheck = items.reduce<string | null>((m, i) => (i.last_checked_on && (!m || i.last_checked_on > m) ? i.last_checked_on : m), null);
  const spent = events.reduce((s, e) => s + Number(e.cost), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/fasilitas" className="inline-flex min-h-11 items-center text-sm font-medium text-emerald-700 hover:underline">
          ← Semua kamar
        </Link>
        <div className="mt-1 flex items-center gap-3">
          {shared ? null : <RoomBadge code={code} />}
          <div>
            <h1 className="text-2xl sm:text-3xl">{shared ? "Area bersama" : `Fasilitas kamar ${code}`}</h1>
            <p className="text-stone-600">Ketuk kondisi tiap barang saat mengecek. Semua perubahan tersimpan di riwayat.</p>
          </div>
        </div>
      </div>

      <SummaryStrip
        figures={[
          { label: "Perlu tindakan", value: String(issues), note: `dari ${items.length} barang`, tone: issues ? "alert" : "plain" },
          { label: "Terakhir dicek", value: lastCheck ? formatDate(lastCheck) : "Belum", note: "Cek saat penghuni keluar dan masuk" },
          { label: "Biaya tercatat", value: rupiah(spent), note: "Perbaikan dan penggantian" },
        ]}
      />

      {items.length > 0 && <CheckAll code={code} itemIds={ids} />}

      <Panel title="Daftar barang" id="items">
        {items.length === 0 ? (
          <p className="px-4 py-4 text-sm text-stone-600">Belum ada barang tercatat.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {items.map((i) => {
              const history = events.filter((e) => e.item_id === i.id);
              return (
                <li key={i.id} className="space-y-3 px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900">{i.type.name}</p>
                      <p className="text-sm text-stone-600">
                        {[i.location_note, i.notes ?? i.type.spec].filter(Boolean).join(", ") || "\u00a0"}
                      </p>
                    </div>
                  </div>
                  <ConditionPicker code={code} itemId={i.id} current={i.condition} name={i.type.name} />
                  <p className="text-xs text-stone-500">
                    {i.last_checked_on ? `Dicek ${formatDate(i.last_checked_on)}` : "Belum pernah dicek"}
                    {i.purchased_on && `. Dibeli ${formatDate(i.purchased_on)}`}
                    {i.purchase_cost ? ` (${rupiah(Number(i.purchase_cost))})` : ""}
                  </p>
                  <EventForm code={code} itemId={i.id} today={today} />
                  {history.length > 0 && (
                    <details className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-sm font-semibold text-stone-700">
                        <span aria-hidden="true" className="mr-2 inline-block transition group-open:rotate-90">›</span>
                        Riwayat ({history.length})
                      </summary>
                      <ul className="space-y-2 px-3 pb-3">
                        {history.map((e) => (
                          <li key={e.id} className="flex flex-wrap justify-between gap-x-3 text-sm">
                            <span className="text-stone-800">
                              {formatDate(e.event_date)}, {EVENT_LABEL[e.event_type]}
                              {e.condition_after && `: ${CONDITION_LABEL[e.condition_after]}`}
                              {e.notes && ` (${e.notes})`}
                            </span>
                            {Number(e.cost) > 0 && <span className="font-semibold tabular-nums text-stone-900">{rupiah(Number(e.cost))}</span>}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {isOwner && (
        <AddItem
          code={code}
          shared={shared}
          types={(types ?? []).filter((t) => t.per_room !== shared).map((t) => ({ id: t.id, name: t.name }))}
        />
      )}
    </div>
  );
}
