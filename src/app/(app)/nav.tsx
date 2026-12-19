"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const MENU = [
  { href: "/", label: "Dashboard" },
  { href: "/kamar", label: "Kamar & Penghuni" },
  { href: "/pembayaran", label: "Pembayaran" },
  { href: "/bill", label: "Bill Bulanan" },
  { href: "/fasilitas", label: "Fasilitas" },
  { href: "/laporan", label: "Laporan" },
  { href: "/pengaturan", label: "Pengaturan" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

// Phones: one scrollable row of tabs under the header. Computers: a sidebar.
// The active item depends on the URL, which for pages like /kamar/2-5 is only
// known at request time, so the layout shows <MenuList pathname={null} />
// (no highlight) inside <Suspense> until <Nav /> streams in.
export function Nav() {
  const pathname = usePathname();
  return <MenuList pathname={pathname} />;
}

export function MenuList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Menu utama">
      <ul className="flex gap-1 overflow-x-auto px-3 pb-2 md:flex-col md:overflow-visible md:p-0">
        {MENU.map((item) => {
          const active = pathname !== null && isActive(pathname, item.href);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium " +
                  (active
                    ? "bg-emerald-700 text-white"
                    : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900")
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
