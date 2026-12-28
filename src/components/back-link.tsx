import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// "Back to …" above a page title: a small pill in a 44px tap area.
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="tap-pill group inline-flex min-h-11 items-center">
      <span className="key key-plain key-small inline-flex items-center gap-1.5 rounded-full py-1.5 pl-2.5 pr-3.5 text-sm font-semibold">
        <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
        {children}
      </span>
    </Link>
  );
}
