import { named } from "@/lib/i18n-shared";
import { getT, titled } from "@/lib/i18n";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { EmptyRow, Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { FacilityArt, FacilityPhoto, facilityPhoto } from "@/components/facility-art";
import { conditionLabel, CONDITION_TONE, SHARED_CODE, type Condition } from "@/lib/facilities";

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
  const supabase = await createClient();
  const { t, lang } = await getT();
  const yearStart = `${YEAR.format(new Date())}-01-01`;
  const [{ data, error }, { data: rooms }, { data: costs }] = await Promise.all([
    supabase
      .from("facility_items")
      .select("id, condition, last_checked_on, location_note, notes, photo_path, type:facility_types!inner(name, name_en), room:rooms(code)"),
    supabase.from("rooms").select("code").order("code"),
    supabase.from("facility_events").select("cost").gte("event_date", yearStart).gt("cost", 0),
  ]);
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
  const groups = [...(rooms ?? []).map((r) => r.code), SHARED_CODE].map((code) => {
    const list = items.filter((i) => (i.room?.code ?? SHARED_CODE) === code);
    const unchecked = list.some((i) => !i.last_checked_on);
    const oldest = list.reduce<string | null>((m, i) => (i.last_checked_on && (!m || i.last_checked_on < m) ? i.last_checked_on : m), null);
    return { code, total: list.length, issues: list.filter((i) => i.condition !== "tersedia").length, checked: unchecked ? null : oldest };
  });
  const neverChecked = groups.filter((g) => g.total > 0 && !g.checked).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("Fasilitas & Inventaris", "Facilities & Inventory")}
        subtitle={t("Barang di tiap kamar dan area bersama, kondisinya, dan biaya perbaikan.", "Items in each room and shared area, their condition, and repair costs.")}
      />

      <SummaryStrip
        figures={[
          {
            label: t("Perlu tindakan", "Needs action"),
            value: String(issues.length),
            note: issues.length
              ? t("Barang rusak atau perlu diperbaiki", "Items broken or needing repair")
              : t("Semua barang dalam kondisi baik", "Every item is in good condition"),
            tone: issues.length ? "alert" : "plain",
          },
          {
            label: t("Belum pernah dicek", "Never checked"),
            value: t(`${neverChecked} lokasi`, `${neverChecked} place${neverChecked === 1 ? "" : "s"}`),
            note: t("Cek saat penghuni keluar dan masuk", "Check when tenants move out and in"),
          },
          {
            label: `${t("Biaya", "Costs")} ${YEAR.format(new Date())}`,
            value: rupiah(spent),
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
                  <Link href={`/fasilitas/${code}`} className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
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

      <Panel title={t("Per kamar", "By room")} id="rooms">
        {groups.length === 0 ? (
          <EmptyRow>{t("Belum ada kamar.", "No rooms yet.")}</EmptyRow>
        ) : (
          <ul className="grid divide-y divide-stone-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {groups.map((g) => (
              <li key={g.code} className="sm:border-b sm:border-stone-100">
                <Link href={`/fasilitas/${g.code}`} className="flex items-center gap-3 px-4 py-4 hover:bg-stone-50 sm:px-5">
                  {g.code === SHARED_CODE ? <SharedBadge /> : <RoomBadge code={g.code} />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-stone-900">{g.code === SHARED_CODE ? t("Area bersama", "Shared area") : `${t("Kamar", "Room")} ${g.code}`}</span>
                    <span className="block text-sm text-stone-600">
                      {g.checked ? `${t("Dicek", "Checked")} ${formatDate(g.checked, lang)}` : t("Belum dicek semua", "Not all checked yet")}
                    </span>
                  </span>
                  {g.issues > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red-600" />
                      {t(`${g.issues} masalah`, `${g.issues} issue${g.issues === 1 ? "" : "s"}`)}
                    </span>
                  ) : (
                    <span className="text-sm text-stone-500">{t(`${g.total} barang`, `${g.total} item${g.total === 1 ? "" : "s"}`)}</span>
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
