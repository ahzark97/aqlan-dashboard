import { Bug, Droplets, Flame, GlassWater, HandPlatter, PaintRoller, Shirt, Sparkles, Wrench, Zap, type LucideIcon } from "lucide-react";

// A friendly icon and colour for a service, guessed from its name, so the
// owner's own services ("Kuras toren", "Isi galon"…) get a picture too.
type Look = { Icon: LucideIcon; tone: string };

const LOOKS: [RegExp, Look][] = [
  [/toren|tank|air\b|water tank/i, { Icon: Droplets, tone: "bg-cat-water text-cat-water-ink" }],
  [/galon|gallon|minum/i, { Icon: GlassWater, tone: "bg-cat-water text-cat-water-ink" }],
  [/gas|lpg|elpiji/i, { Icon: Flame, tone: "bg-cat-pay text-cat-pay-ink" }],
  [/pest|hama|rayap|kecoa|tikus/i, { Icon: Bug, tone: "bg-cat-online text-cat-online-ink" }],
  [/listrik|electric|lampu/i, { Icon: Zap, tone: "bg-cat-power text-cat-power-ink" }],
  [/pipa|ledeng|plumb|wc|kran/i, { Icon: Wrench, tone: "bg-cat-net text-cat-net-ink" }],
  [/cat\b|paint|dinding/i, { Icon: PaintRoller, tone: "bg-cat-pay text-cat-pay-ink" }],
  [/laundry|cuci|setrika/i, { Icon: Shirt, tone: "bg-cat-net text-cat-net-ink" }],
  [/clean|bersih|sapu|pel/i, { Icon: Sparkles, tone: "bg-cat-power text-cat-power-ink" }],
];

export function serviceLook(name: string, kind: "upkeep" | "tenant"): Look {
  for (const [re, look] of LOOKS) if (re.test(name)) return look;
  return kind === "upkeep"
    ? { Icon: Wrench, tone: "bg-cat-other text-cat-other-ink" }
    : { Icon: HandPlatter, tone: "bg-cat-other text-cat-other-ink" };
}

export function ServiceIcon({ name, kind, size = "md" }: { name: string; kind: "upkeep" | "tenant"; size?: "sm" | "md" | "lg" }) {
  const { Icon, tone } = serviceLook(name, kind);
  const box = size === "lg" ? "h-12 w-12 rounded-2xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl";
  const icon = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${box} ${tone}`} aria-hidden="true">
      <Icon className={icon} />
    </span>
  );
}
