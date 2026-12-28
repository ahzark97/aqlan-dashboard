import { Play } from "lucide-react";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// The Google Play button. Not shown until SITE.playStore has an address.
export function GetKozin({ t }: { t: T }) {
  if (!SITE.playStore) return null;
  return (
    <a href={SITE.playStore} className="glass glass-tilt mx-auto flex min-h-14 w-fit items-center gap-3 rounded-xl px-4 py-2 text-left hover:[--glass-solid:70%]">
      <Play aria-hidden="true" className="h-5 w-5 shrink-0 text-air-gold" />
      <span className="leading-tight">
        <span className="block text-sm font-semibold">Google Play</span>
        <span className="mt-0.5 block text-xs text-air-soft">{t("Unduh gratis", "Free download")}</span>
      </span>
    </a>
  );
}
