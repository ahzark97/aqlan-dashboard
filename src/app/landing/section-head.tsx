import type { ReactNode } from "react";

// Spacing on the landing page: SECTION between sections, 10 from a heading to
// its content and between blocks, 5 between cards, 6 inside a card.
export const SECTION = "scroll-mt-16 px-4 py-10 sm:px-6 sm:py-14";

// Every section on the landing page starts the same way: same size, weight,
// width and distance to what follows.
export function SectionHead({ title, children, mark }: { title: string; children?: ReactNode; mark?: ReactNode }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      {mark && <div className="mb-5 flex justify-center">{mark}</div>}
      <h2 className="text-3xl sm:text-4xl">{title}</h2>
      {children && <p className="mt-3 opacity-80">{children}</p>}
    </div>
  );
}
