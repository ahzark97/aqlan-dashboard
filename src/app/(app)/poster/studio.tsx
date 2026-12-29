"use client";

import dynamic from "next/dynamic";

export type PosterKos = { name: string; logo: string | null; rules: string; only: string; phone: string; house: boolean; wifi: { name: string; password: string } | null };

// The editor measures letters and remembers changes on this device, so it only
// runs in the browser.
const Editor = dynamic(() => import("./editor").then((m) => m.Editor), { ssr: false, loading: () => <div aria-busy="true" className="h-96 animate-pulse rounded-2xl bg-stone-200/70" /> });

export function PosterStudio({ kos }: { kos: PosterKos }) {
  return <Editor kos={kos} />;
}
