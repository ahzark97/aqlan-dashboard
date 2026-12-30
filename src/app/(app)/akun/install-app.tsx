"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronRight, Smartphone } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Popup, popupNo } from "@/components/popup";
import { installed, onInstall, promptInstall, type Way, wayToInstall } from "@/lib/install";

// Phones only: put Kozin on the home screen. Android asks by itself; an iPhone
// can't be asked, so it gets the steps. Gone once it is installed.
export function InstallApp({ className, icon }: { className: string; icon: string }) {
  const t = useT();
  const show = useSyncExternalStore(onInstall, () => !installed(), () => false);
  const [steps, setSteps] = useState<Way | null>(null);
  if (!show) return null;
  const go = async () => { if (!(await promptInstall())) setSteps(wayToInstall()); };
  const list = steps === "iphone"
    ? [t("Buka kozin.id di Safari", "Open kozin.id in Safari"), t("Ketuk tombol Bagikan, kotak dengan panah ke atas", "Tap the Share button, a box with an arrow up"), t("Pilih Tambah ke Layar Utama, lalu Tambah", "Choose Add to Home Screen, then Add")]
    : [t("Buka kozin.id di Chrome", "Open kozin.id in Chrome"), t("Ketuk menu titik tiga di kanan atas", "Tap the three-dot menu at the top right"), t("Pilih Instal aplikasi atau Tambahkan ke layar utama", "Choose Install app or Add to Home screen")];
  return (
    <li id="pasang" className="md:hidden">
      <button type="button" onClick={() => void go()} className={className}>
        <Smartphone className={icon} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-stone-900">{t("Pasang di HP", "Install on this phone")}</span>
          <span className="block text-sm text-stone-600">{t("Buka dari ikon, layar penuh", "Open from an icon, full screen")}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />
      </button>
      {steps && (
        <Popup title={t("Pasang Kozin di HP", "Install Kozin on your phone")} icon={Smartphone} onClose={() => setSteps(null)}>
          <ol className="space-y-2.5 text-sm text-stone-800">
            {list.map((x, i) => <li key={x} className="flex items-center gap-3"><span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 font-semibold text-emerald-800">{i + 1}</span>{x}</li>)}
          </ol>
          <button type="button" data-safe onClick={() => setSteps(null)} className={popupNo + " w-full"}>{t("Mengerti", "Got it")}</button>
        </Popup>
      )}
    </li>
  );
}
