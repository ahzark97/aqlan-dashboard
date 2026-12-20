import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { EmptyRow, Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { FacilityArt } from "@/components/facility-art";
import { CONDITION_LABEL, CONDITION_TONE, SHARED_CODE, type Condition } from "@/lib/facilities";

export const metadata = { title: "Fasilitas & Inventaris · Aqlan Residence" };

type Row = {
  id: string;
  condition: Condition;
  last_checked_on: string | null;
  location_note: string | null;
  notes: string | null;
  photo_path: string | null;
  type: { name: string };
  room: { code: string } | null;
};

const YEAR = new Intl.DateTimeFormat("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" });

export default async function FacilitiesPage() {
  const supabase = await createClient();
  const yearStart = `${YEAR.format(new Date())}-01-01`;
  const [{ data, error }, { data: rooms }, { data: costs }] = await Promise.all([
    supabase
      .from("facility_items")
      .select("id, condition, last_checked_on, location_note, notes, photo_path, type:facility_types!inner(name), room:rooms(code)"),
    supabase.from("rooms").select("code").order("code"),
    supabase.from("facility_events").select("cost").gte("event_date", yearStart).gt("cost", 0),
  ]);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Data fasilitas tidak terbaca. Muat ulang halaman.</p>;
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
  const groups = [...(rooms ?? []).map((r) => r.code), SHARED_CODE].map((code) => {
    const list = items.filter((i) => (i.room?.code ?? SHARED_CODE) === code);
    const unchecked = list.some((i) => !i.last_checked_on);
    const oldest = list.reduce<string | null>((m, i) => (i.last_checked_on && (!m || i.last_checked_on < m) ? i.last_checked_on : m), null);
    return { code, total: list.length, issues: list.filter((i) => i.condition !== "tersedia").length, checked: unchecked ? null : oldest };
  });
  const neverChecked = groups.filter((g) => g.total > 0 && !g.checked).length;

  return (
    <div className="space-y-8">
      <PageHeader title="Fasilitas & Inventaris" subtitle="Barang di tiap kamar dan area bersama, kondisinya, dan biaya perbaikan." />

      <SummaryStrip
        figures={[
          {
            label: "Perlu tindakan",
            value: String(issues.length),
            note: issues.length ? "Barang rusak atau perlu diperbaiki" : "Semua barang dalam kondisi baik",
            tone: issues.length ? "alert" : "plain",
          },
          { label: "Belum pernah dicek", value: `${neverChecked} lokasi`, note: "Cek saat penghuni keluar dan masuk" },
          { label: `Biaya ${YEAR.format(new Date())}`, value: rupiah(spent), note: "Perbaikan dan penggantian" },
        ]}
      />

      {issues.length > 0 && (
        <Panel title="Perlu tindakan" id="issues">
          <ul className="divide-y divide-stone-100">
            {issues.map((i) => {
              const code = i.room?.code ?? SHARED_CODE;
              const tone = CONDITION_TONE[i.condition];
              return (
                <li key={i.id}>
                  <Link href={`/fasilitas/${code}`} className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cream text-emerald-800 ring-1 ring-stone-200">
                      {i.photo_path && photoUrl.get(i.photo_path) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed URL
                        <img src={photoUrl.get(i.photo_path) ?? undefined} alt={`Foto ${i.type.name}`} className="h-full w-full object-cover" />
                      ) : (
                        <FacilityArt name={i.type.name} className="h-11 w-11" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-stone-900">{i.type.name}</span>
                      <span className="block truncate text-sm text-stone-600">
                        {i.room ? `Kamar ${i.room.code}` : i.location_note ?? "Area bersama"}
                        {i.notes && `, ${i.notes}`}
                      </span>
                    </span>
                    <span className={"inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold " + tone.text}>
                      <span aria-hidden="true" className={"h-2 w-2 rounded-full " + tone.dot} />
                      {CONDITION_LABEL[i.condition]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <Panel title="Per kamar" id="rooms">
        {groups.length === 0 ? (
          <EmptyRow>Belum ada kamar.</EmptyRow>
        ) : (
          <ul className="grid divide-y divide-stone-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {groups.map((g) => (
              <li key={g.code} className="sm:border-b sm:border-stone-100">
                <Link href={`/fasilitas/${g.code}`} className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                  {g.code === SHARED_CODE ? <SharedBadge /> : <RoomBadge code={g.code} />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-stone-900">{g.code === SHARED_CODE ? "Area bersama" : `Kamar ${g.code}`}</span>
                    <span className="block text-sm text-stone-600">
                      {g.checked ? `Dicek ${formatDate(g.checked)}` : "Belum dicek semua"}
                    </span>
                  </span>
                  {g.issues > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-600" />
                      {g.issues} masalah
                    </span>
                  ) : (
                    <span className="text-sm text-stone-500">{g.total} barang</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function SharedBadge() {
  return (
    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-700">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 4l9 6.5" />
        <path d="M5 9.5V20h14V9.5" />
        <path d="M10 20v-5h4v5" />
      </svg>
    </span>
  );
}
