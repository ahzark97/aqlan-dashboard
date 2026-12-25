import {
  Droplet, FileCheck2, Flame, Globe, Landmark, Percent, ReceiptText, ShieldCheck, Sparkles, UserRound, Wifi, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";

const POWER = "bg-cat-power text-cat-power-ink", NET = "bg-cat-net text-cat-net-ink", WATER = "bg-cat-water text-cat-water-ink";
const PAY = "bg-cat-pay text-cat-pay-ink", ONLINE = "bg-cat-online text-cat-online-ink", OTHER = "bg-cat-other text-cat-other-ink";

const BUILTIN: Record<string, [LucideIcon, string]> = {
  listrik_gedung: [Zap, POWER],
  air_pam: [Droplet, WATER],
  internet: [Wifi, NET],
  gaji_penjaga: [UserRound, PAY],
  layanan_online: [Globe, ONLINE],
  komisi: [Percent, POWER],
  perawatan: [Wrench, WATER],
  lainnya: [ReceiptText, OTHER],
};

// The owner's own types get an icon from a word in the name, else a letter.
const WORDS: [RegExp, LucideIcon, string][] = [
  [/legal|izin|permit|surat/i, FileCheck2, ONLINE],
  [/bersih|sampah|clean|rubbish/i, Sparkles, NET],
  [/aman|satpam|secur|cctv/i, ShieldCheck, WATER],
  [/\bgas\b|galon/i, Flame, PAY],
  [/pajak|pbb|\btax\b/i, Landmark, POWER],
];
const TINTS = [PAY, NET, WATER, POWER, ONLINE];

export function TypeIcon({ label, builtin }: { label: string; builtin: string | null }) {
  const word = builtin ? undefined : WORDS.find(([re]) => re.test(label));
  const [Icon, tint] = builtin ? BUILTIN[builtin] ?? BUILTIN.lainnya : word ? [word[1], word[2]] : [null, TINTS[[...label].reduce((n, c) => n + c.codePointAt(0)!, 0) % TINTS.length]];
  return (
    <span aria-hidden="true" className={"grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold " + tint}>
      {Icon ? <Icon className="h-4 w-4" /> : label.trim().charAt(0).toUpperCase()}
    </span>
  );
}
