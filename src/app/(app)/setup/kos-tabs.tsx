import Link from "next/link";
import { TabBar } from "@/components/tab-bar";
import type { getT } from "@/lib/i18n";

type T = Awaited<ReturnType<typeof getT>>["t"];

// Once the setup guide is finished, Kos Saya is about the building only:
// details, rooms, rooms with their own price, and staff. Prices for the whole
// kos and the bank account are changed in Pengaturan, in one place.
export function KosTabs({ t, on }: { t: T; on: "kos" | "kamar" | "harga" | "staf" }) {
  return (
    <TabBar
      label={t("Bagian Kos Saya", "My Kos parts")}
      tabs={[
        { href: "/setup", label: t("Data kos", "Kos details"), short: t("Data", "Details"), on: on === "kos" },
        { href: "/setup?step=2", label: t("Kamar", "Rooms"), short: t("Kamar", "Rooms"), on: on === "kamar" },
        { href: "/setup?step=3", label: t("Harga per kamar", "Room prices"), short: t("Harga", "Prices"), on: on === "harga" },
        { href: "/setup/staf", label: t("Staf", "Staff"), short: t("Staf", "Staff"), on: on === "staf" },
      ]}
    />
  );
}

export function KosSubtitle({ t }: { t: T }) {
  return (
    <>
      {t("Bangunan, kamar, dan staf. Harga umum dan rekening ada di", "Your building, rooms and staff. Standard prices and the bank account are in")}{" "}
      <Link href="/pengaturan" className="font-semibold text-emerald-800 underline underline-offset-2">{t("Pengaturan", "Settings")}</Link>.
    </>
  );
}
