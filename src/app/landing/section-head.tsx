import type { ReactNode } from "react";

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
