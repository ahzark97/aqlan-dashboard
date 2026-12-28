import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// Kozin's accounts in the footer. Without an address in SITE.social an icon is
// faint and has no link, and one "Segera" stands for all of them.
const ICONS: [keyof typeof SITE.social, string, string][] = [
  ["youtube", "YouTube", "M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.200 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.800 2.500 2.500 0 0 0 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.800ZM10 15V9l5.200 3L10 15Z"],
  ["instagram", "Instagram", "M8 2h8a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6Zm0 2a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4V8a4 4 0 0 0-4-4H8Zm4 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.200-3.400a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400Z"],
  ["tiktok", "TikTok", "M13 2h3.200c.3 2.500 1.800 4.200 4.300 4.500v3.200c-1.600 0-3-.5-4.200-1.300V15.500a6.500 6.500 0 1 1-7.500-6.400v3.400a3.200 3.200 0 1 0 4.200 3V2Z"],
  ["facebook", "Facebook", "M22 12a10 10 0 1 0-11.600 9.900v-7H7.900V12h2.500V9.800c0-2.500 1.500-3.900 3.800-3.900 1.100 0 2.200.2 2.200.2v2.500h-1.200c-1.200 0-1.600.8-1.600 1.600V12h2.700l-.4 2.900h-2.300v7A10 10 0 0 0 22 12Z"],
];

export function SocialLinks({ t }: { t: T }) {
  const none = ICONS.every(([id]) => !SITE.social[id]);
  return (
    <div className="-ml-2.5 flex items-center gap-1 md:mt-3">
      <ul className="flex">
        {ICONS.map(([id, name, d]) => {
          const icon = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5"><path d={d} /></svg>;
          const box = "flex h-10 w-10 items-center justify-center rounded-lg ";
          return (
            <li key={id}>
              {SITE.social[id] ? (
                <a href={SITE.social[id]} target="_blank" rel="noopener noreferrer" aria-label={name} className={box + "text-chrome-ink/85 hover:bg-cream/10 hover:text-snow"}>{icon}</a>
              ) : (
                <span title={`${name}: ${t("segera", "soon")}`} className={box + "text-chrome-ink/50"}>{icon}<span className="sr-only">{name}: {t("segera", "soon")}</span></span>
              )}
            </li>
          );
        })}
      </ul>
      {none && <span aria-hidden="true" className="text-xs text-chrome-ink/70">{t("Segera", "Soon")}</span>}
    </div>
  );
}
