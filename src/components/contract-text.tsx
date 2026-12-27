import { contractParts } from "@/lib/contract";

// A contract's text as people read it on screen.
export function ContractText({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-[0.9375rem] leading-relaxed text-stone-800 [overflow-wrap:anywhere]">
      {contractParts(text).filter((p) => p.text).map((p, i) =>
        p.head === "title" ? <h3 key={i} className="pb-1 text-base font-bold text-stone-900">{p.text}</h3>
        : p.head === "point" ? <h4 key={i} className="pt-2 font-semibold text-stone-900">{p.text}</h4>
        : <p key={i}>{p.text}</p>)}
    </div>
  );
}
