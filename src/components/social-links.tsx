import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// Kozin's accounts in the footer. Without an address in SITE.social an icon is
// faint and has no link, and one "Segera" stands for all of them.
const ICONS: [keyof typeof SITE.social, string, string][] = [
  ["youtube", "YouTube", "M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.200 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.800 2.500 2.500 0 0 0 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.800ZM10 15V9l5.200 3L10 15Z"],
  ["instagram", "Instagram", "M8 2h8a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6Zm0 2a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4V8a4 4 0 0 0-4-4H8Zm4 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.200-3.400a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400Z"],
  ["threads", "Threads", "M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"],
  ["tiktok", "TikTok", "M13 2h3.200c.3 2.500 1.800 4.200 4.300 4.500v3.200c-1.600 0-3-.5-4.200-1.300V15.500a6.500 6.500 0 1 1-7.500-6.400v3.400a3.200 3.200 0 1 0 4.200 3V2Z"],
  ["facebook", "Facebook", "M22 12a10 10 0 1 0-11.600 9.900v-7H7.900V12h2.500V9.800c0-2.500 1.500-3.900 3.800-3.900 1.100 0 2.200.2 2.200.2v2.500h-1.200c-1.200 0-1.600.8-1.600 1.600V12h2.700l-.4 2.900h-2.300v7A10 10 0 0 0 22 12Z"],
];

export function SocialLinks({ t }: { t: T }) {
  const none = ICONS.every(([id]) => !SITE.social[id]);
  return (
    <div className="mt-4 flex items-center gap-3">
      <ul className="flex flex-wrap gap-2.5">
        {ICONS.map(([id, name, d]) => {
          const icon = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5"><path d={d} /></svg>;
          const box = "flex h-11 w-11 items-center justify-center rounded-xl ring-1 ring-cream/15 transition-colors ";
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
