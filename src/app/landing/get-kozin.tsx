import type { CSSProperties } from "react";
import { Globe, Play } from "lucide-react";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// Where to get Kozin: the website and Google Play. Each stays a plain
// "Segera" box, not a button, until it's real: the web once sign-up opens,
// Google Play once SITE.playStore has an address.
export function GetKozin({ t, open }: { t: T; open: boolean }) {
  const places = [
    { Icon: Globe, name: t("Daftar di web", "Sign up on the web"), href: open ? "/daftar" : "", soon: t("Segera dibuka", "Opening soon"), now: t("HP dan komputer", "Phone and computer") },
    { Icon: Play, name: "Google Play", href: SITE.playStore, soon: t("Segera hadir", "Coming soon"), now: t("Unduh gratis", "Free download") },
  ];
  const box = "glass glass-tilt flex min-h-14 items-center gap-3 rounded-xl px-4 py-2 ";
  return (
    <ul className="mx-auto grid max-w-md grid-cols-2 gap-3 text-left">
      {places.map(({ Icon, name, href, soon, now }, i) => {
        const inside = (
          <>
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-air-gold" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold">{name}</span>
              <span className="mt-0.5 block text-xs text-air-soft">{href ? now : soon}</span>
            </span>
          </>
        );
        return <li key={name} style={{ "--i": 4 + i * 2 } as CSSProperties} className="reveal">{href ? <a href={href} className={box + "hover:[--glass-solid:70%]"}>{inside}</a> : <span className={box}>{inside}</span>}</li>;
      })}
    </ul>
  );
}
