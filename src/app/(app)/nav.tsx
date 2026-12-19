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

// Phones: one scrollable row of tabs in the teal header. Computers: the teal sidebar.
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
      <ul className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:flex-col md:gap-0.5 md:overflow-visible md:p-0">
        {MENU.map((item) => {
          const active = pathname !== null && isActive(pathname, item.href);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors md:rounded-xl md:px-3 md:py-2.5 " +
                  (active
                    ? "bg-cream text-emerald-900"
                    : "text-emerald-100/80 hover:bg-white/10 hover:text-white")
                }
              >
                <span
                  aria-hidden="true"
                  className={
                    "hidden h-1.5 w-1.5 rounded-full md:block " + (active ? "bg-gold-500" : "bg-emerald-100/25")
                  }
                />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
