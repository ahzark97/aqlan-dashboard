"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

// One group of footer links: open on a computer, a line to tap on a phone. The
// links are always in the page, so search engines find them.
export function FooterGroup({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId();
  const title = "font-display font-bold text-cream";
  return (
    <nav aria-label={name} className="max-md:border-b max-md:border-cream/15">
      <p className={title + " max-md:hidden"}>{name}</p>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={title + " flex min-h-12 w-full items-center justify-between text-left md:hidden"}>
        {name}<ChevronDown aria-hidden="true" className={"h-5 w-5 transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      <ul id={id} className={"mt-1.5 max-md:mb-2 max-md:mt-0 " + (open ? "" : "max-md:hidden")}>{children}</ul>
    </nav>
  );
}
