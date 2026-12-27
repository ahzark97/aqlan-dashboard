import { TabBar } from "@/components/tab-bar";
import type { T } from "@/lib/i18n-shared";

// The owner's Tugas lives here, beside the items, so the menu stays short.
// Staff have Tugas in their own menu and don't get this bar.
export function FacilityTabs({ t, on }: { t: T; on: "items" | "tasks" }) {
  return (
    <TabBar
      label={t("Bagian fasilitas", "Facility parts")}
      tabs={[
        { href: "/fasilitas", label: t("Barang & perbaikan", "Items & repairs"), short: t("Barang", "Items"), on: on === "items" },
        { href: "/tugas", label: t("Tugas & laporan penghuni", "Tasks & tenant reports"), short: t("Tugas", "Tasks"), on: on === "tasks" },
      ]}
    />
  );
}
