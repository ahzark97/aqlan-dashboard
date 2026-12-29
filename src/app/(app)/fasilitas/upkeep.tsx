import { Hammer } from "lucide-react";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bodyOf, loadTemplates } from "@/lib/templates";
import { Fold } from "@/components/ledger";
import { SERVICE_COLUMNS, type Service } from "@/lib/services";
import { UpkeepBoard, type UpkeepJob, type UpkeepTile } from "./upkeep-form";

// Fasilitas: building upkeep the owner set up in Pengaturan (kuras toren,
// pest control, …): when each was last done, and a short history.
export async function UpkeepPanel({ owner, today, rooms }: { owner: boolean; today: string; rooms: string[] }) {
  const [{ t }, supabase, src] = await Promise.all([getT(), createClient(), sources()]);
  const [{ data: svcRows }, { data: jobs }, templates, { data: kos }] = await Promise.all([
    supabase.from("services").select(SERVICE_COLUMNS).eq("kind", "upkeep").eq("active", true).order("sort").order("created_at"),
    supabase
      .from("service_jobs")
      .select("id, service_id, done_on, amount, note, room:rooms(code), service:services!inner(name, kind)")
      .is("tenancy_id", null)
      .order("done_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60),
    loadTemplates(supabase, src.kos),
    supabase.from(src.kos).select("property_name").maybeSingle(),
  ]);
  const services = (svcRows ?? []) as Service[];
  const history = (jobs ?? []) as unknown as {
    id: string; service_id: string; done_on: string; amount: number; note: string | null;
    room: { code: string } | null; service: { name: string; kind: string };
  }[];

  const tiles: UpkeepTile[] = services.map((s) => {
    const last = history.find((j) => j.service_id === s.id);
    return {
      id: s.id,
      name: s.name,
      price: owner ? s.unit_price : null,
      vendor: s.vendor_name,
      phone: s.vendor_phone,
      lastDone: last?.done_on ?? null,
      count: history.filter((j) => j.service_id === s.id).length,
    };
  });
  const recent: UpkeepJob[] = history.slice(0, 8).map((j) => ({
    id: j.id,
    name: j.service.name,
    done_on: j.done_on,
    room: j.room?.code ?? null,
    amount: owner ? Number(j.amount) : null,
    note: j.note,
  }));

  return (
    <Fold Icon={Hammer} tone="bg-cat-pay text-cat-pay-ink" title={t("Servis gedung", "Building upkeep")} id="servis" note={services.length ? t(`${services.length} jenis`, `${services.length} kind${services.length === 1 ? "" : "s"}`) : t("Belum ada", "None yet")}>
      {services.length === 0 ? (
        <p className="px-4 py-5 text-sm text-stone-600 sm:px-5">
          {t("Belum ada servis. ", "No services yet. ")}
          {owner && (
            <Link href="/pengaturan?tab=tim#s-upkeep" className="font-semibold text-emerald-800 underline">
              {t("Tambah di Pengaturan", "Add them in Settings")}
            </Link>
          )}
        </p>
      ) : (
        <UpkeepBoard tiles={tiles} recent={recent} rooms={rooms} today={today} owner={owner} vendorBody={bodyOf("vendor", templates)} kos={kos?.property_name ?? "kos"} />
      )}
    </Fold>
  );
}
