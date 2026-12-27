import type { CSSProperties, ReactNode } from "react";

// Spacing on the landing page: SECTION between sections, 10 from a heading to
// its content and between blocks, 5 between cards, 6 inside a card.
export const SECTION = "scroll-mt-10! px-4 py-10 sm:scroll-mt-4! sm:px-6 sm:py-16";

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

// How a section starts. On a phone always from the left, like the text below
// it. On a computer the title stands left with its line beside it; "center" is
// for the two sections that show one thing in the middle (demo and prices).
export function SectionHead({ title, center, children }: { title: string; center?: boolean; children?: ReactNode }) {
  return (
    <div className={"mb-7 sm:mb-10 " + (center ? "mx-auto max-w-3xl sm:text-center" : "lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-12")}>
      <h2 className="text-balance text-[2rem] leading-[1.1] tracking-[-0.02em] sm:text-5xl"><Words scroll>{title}</Words></h2>
      {children && <p className={"mt-3 max-w-2xl text-pretty text-air-soft sm:mt-4 sm:text-lg [&_strong]:font-bold " + (center ? "sm:mx-auto sm:text-balance" : "lg:mt-0 lg:pb-1")}>{children}</p>}
    </div>
  );
}
