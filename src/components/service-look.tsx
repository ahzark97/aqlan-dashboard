import { HandPlatter, Wrench } from "lucide-react";
import { wordLook, type Look } from "@/components/word-look";

// A friendly icon and colour for a service, guessed from its name, so the
// owner's own services ("Kuras toren", "Isi galon"…) get a picture too.
export function serviceLook(name: string, kind: "upkeep" | "tenant"): Look {
  const look = wordLook(name);
  if (look) return look;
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
