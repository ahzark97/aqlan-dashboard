import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { sources, isOwner, manages } from "@/lib/auth";
import { rulesText } from "@/lib/contract";
import { isHouse } from "@/lib/house";
import { getT, titled } from "@/lib/i18n";
import { formatWhatsapp } from "@/lib/phone";
import { isPng, loadFile } from "@/lib/signature";
import { createClient } from "@/lib/supabase/server";
import { PosterStudio } from "./studio";

export const generateMetadata = () => titled("Poster dan tanda", "Posters and signs");

// Signs to print for the building. Kozin fills in what it knows: the name and
// logo, the house rules, the kind of tenants, and (owner only) the WiFi.
export default async function PosterPage() {
  const [{ t }, owner, runs, house, supabase] = await Promise.all([getT(), isOwner(), manages(), isHouse(), createClient()]);
  const src = await sources();
  const [{ data: s }, { data: wifi }] = await Promise.all([
    supabase.from(src.kos).select("property_name, logo_path, house_rules, kos_types, caretaker_phone").maybeSingle(),
    runs ? supabase.from("kos_secrets").select("wifi_name, wifi_password").maybeSingle() : { data: null },
  ]);
  const logo = s?.logo_path ? await loadFile(supabase, "kos-logo", s.logo_path) : null;
  const types = ((s?.kos_types ?? []) as string[]).filter((x) => x === "putri" || x === "putra");
  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <BackLink href="/alat">{t("Alat & panduan", "Tools & guides")}</BackLink>
        <div className="mt-2"><PageHeader pic="door" title={t("Poster dan tanda", "Posters and signs")} subtitle={t("Pilih, ubah tulisan dan warnanya, lalu cetak di kertas A4.", "Pick one, change the words and colours, then print on A4.")} /></div>
      </div>
      <PosterStudio
        kos={{
          wifiAt: owner ? "/fasilitas#wifi" : undefined,
          name: s?.property_name ?? "",
          logo: logo && logo.length < 700_000 ? `data:image/${isPng(logo) ? "png" : logo[0] === 0x52 ? "webp" : "jpeg"};base64,${Buffer.from(logo).toString("base64")}` : null,
          rules: rulesText(s?.house_rules, house).trim(),
          only: !house && types.length === 1 && (s?.kos_types ?? []).length === 1 ? `Khusus ${types[0]}` : "",
          phone: s?.caretaker_phone ? formatWhatsapp(s.caretaker_phone).replace(/^\+62\s?/, "0") : "",
          house,
          wifi: wifi?.wifi_name ? { name: wifi.wifi_name, password: wifi.wifi_password ?? "" } : null,
        }} />
    </div>
  );
}
