import type { ReactNode } from "react";
import { Pic } from "./pic";

// `pic` is one of the small 3D pictures in public/landing/3d.
export function PageHeader({ title, subtitle, pic, children }: { title: string; subtitle?: ReactNode; pic?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {pic && (
          <span className="grid h-14 w-14 shrink-0 place-items-center self-start rounded-2xl bg-linear-to-br from-emerald-100 to-gold-100 sm:h-[4.5rem] sm:w-[4.5rem]">
            <Pic name={pic} className="h-11 w-11 sm:h-14 sm:w-14" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 max-w-prose text-sm text-stone-600">{subtitle}</p>}
        </div>
      </div>
      {children}
    </header>
  );
}
