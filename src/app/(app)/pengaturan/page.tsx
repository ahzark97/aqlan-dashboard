import { redirect } from "next/navigation";
import { titled } from "@/lib/i18n";
import { SettingsParts, TABS, type Tab } from "./settings-parts";

export const generateMetadata = () => titled("Pengaturan", "Settings");

export default async function SettingsPage({ searchParams }: PageProps<"/pengaturan">) {
  const raw = (await searchParams).tab;
  if (raw === "email") redirect("/pesan"); // its own menu item since 27 Dec 2026; old links keep working
  return <SettingsParts tab={TABS.includes(raw as Tab) ? (raw as Tab) : "harga"} />;
}
