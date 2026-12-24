"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Sign in and join, in the header. A phone has room for one: sign in at the
// top, and join once the hero's own button (id "gabung") has scrolled away.
export function HeaderActions({ href, signIn, join, short }: { href: string; signIn: string; join: string; short: string }) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 100), { rootMargin: "-80px 0px 0px" });
    seen.observe(document.querySelector("#gabung")!);
    return () => seen.disconnect();
  }, []);
  const key = "key key-small min-h-11 items-center rounded-xl px-4 text-sm font-semibold ";
  return (
    <>
      <Link href="/login" className={key + "key-plain ml-auto lg:ml-2 " + (past ? "hidden sm:inline-flex" : "inline-flex")}>
        {signIn}
      </Link>
      <a href={href} className={key + "key-gold " + (past ? "inline-flex max-sm:ml-auto" : "hidden sm:inline-flex")}>
        <span className="sm:hidden">{short}</span>
        <span className="hidden sm:inline">{join}</span>
      </a>
    </>
  );
}
