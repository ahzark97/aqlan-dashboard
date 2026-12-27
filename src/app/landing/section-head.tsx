import type { CSSProperties, ReactNode } from "react";

// Spacing on the landing page: SECTION between sections, 10 from a heading to
// its content and between blocks, 5 between cards, 6 inside a card.
export const SECTION = "scroll-mt-10! px-4 py-12 sm:scroll-mt-4! sm:px-6 sm:py-20";

// A headline whose words land one after another: on opening the page, or with
// "scroll" while it scrolls into view (globals.css, .word).
export function Words({ children, scroll, from = 0 }: { children: string; scroll?: boolean; from?: number }) {
  return children.split(" ").map((word, i) => (
    <span key={i}>
      {i > 0 && " "}
      <span className={scroll ? "word word-scroll" : "word"} style={{ "--i": i + from } as CSSProperties}>{word}</span>
    </span>
  ));
}

// Every section on the landing page starts the same way: same size, weight,
// width and distance to what follows.
export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
      <h2 className="text-balance text-[2rem] leading-[1.1] tracking-[-0.02em] sm:text-5xl"><Words scroll>{title}</Words></h2>
      {children && <p className="mx-auto mt-4 max-w-2xl text-pretty opacity-80 sm:text-lg">{children}</p>}
    </div>
  );
}
