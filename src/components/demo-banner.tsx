import { FlaskConical } from "lucide-react";

// True only on the demo site (NEXT_PUBLIC_DEMO_MODE=1 in its Netlify
// environment). The value is fixed at build time.
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

// A strip across the top of every page on the demo site, so nobody mistakes
// its sample data for the real kos.
export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <div
      role="note"
      className="flex items-center justify-center gap-2 bg-gold-600 px-4 py-1.5 text-center text-xs font-semibold text-black"
    >
      <FlaskConical aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>
        Mode demo: semua data di sini contoh, bukan data kos asli. / Demo mode: sample data only.
      </span>
    </div>
  );
}
