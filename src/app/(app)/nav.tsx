"use client";

import { ThemeSwitch } from "@/components/theme-switch";
import { logout } from "@/app/login/actions";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useIsOwner, useT } from "@/components/lang-provider";

export const MENU = [
  { href: "/", label: ["Dashboard", "Dashboard"], short: ["Dashboard", "Dashboard"] },
  { href: "/kamar", label: ["Kamar & Penghuni", "Rooms & Tenants"], short: ["Kamar", "Rooms"] },
  { href: "/pembayaran", label: ["Pembayaran", "Payments"], short: ["Bayar", "Payments"] },
  { href: "/bill", label: ["Bill Bulanan", "Monthly Bills"], short: ["Bill", "Bills"] },
  { href: "/fasilitas", label: ["Fasilitas", "Facilities"], short: ["Fasilitas", "Facilities"] },
  { href: "/laporan", label: ["Laporan", "Reports"], short: ["Laporan", "Reports"] },
  { href: "/pengaturan", label: ["Pengaturan", "Settings"], short: ["Pengaturan", "Settings"] },
] as const;

// Everyone sees every tab (staff see money blurred inside the pages). On
// phones the first three sit in the bottom bar; the rest open from
// "Lainnya", which also holds the theme switch and Log out.
// Staff's everyday page is Fasilitas, so it takes the Pembayaran spot.
function useMenu() {
  const owner = useIsOwner();
  const third = owner ? "/pembayaran" : "/fasilitas";
  const bar = MENU.filter((m) => m.href === "/" || m.href === "/kamar" || m.href === third);
  return { all: MENU, bar, more: MENU.filter((m) => !bar.includes(m)) };
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

// Computers: the teal sidebar. The active item depends on the URL, which for
// pages like /kamar/2-5 is only known at request time, so the layout shows
// <MenuList pathname={null} /> (no highlight) inside <Suspense> until <Nav />
// streams in.
export function Nav() {
  const pathname = usePathname();
  return <MenuList pathname={pathname} />;
}

export function MenuList({ pathname }: { pathname: string | null }) {
  const t = useT();
  const { all } = useMenu();
  return (
    <nav aria-label={t("Menu utama", "Main menu")}>
      <ul className="flex flex-col gap-0.5">
        {all.map((item) => {
          const active = pathname !== null && isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors " +
                  (active ? "bg-cream text-on-gold" : "text-chrome-ink/80 hover:bg-snow/10 hover:text-snow")
                }
              >
                <span aria-hidden="true" className={"h-1.5 w-1.5 rounded-full " + (active ? "bg-gold-500" : "bg-chrome-ink/25")} />
                {t(item.label[0], item.label[1])}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Phones: a bar fixed to the bottom of the screen, within thumb reach.
export function BottomNav() {
  const pathname = usePathname();
  return <BottomBar pathname={pathname} />;
}

export function BottomBar({ pathname }: { pathname: string | null }) {
  const t = useT();
  // Remember which page the sheet was opened on, so moving to another page
  // closes it without an extra render.
  const [openOn, setOpenOn] = useState<string | null | undefined>(undefined);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => setOpenOn(v ? pathname : undefined);
  const sheet = useRef<HTMLDivElement>(null);
  const { bar: BAR, more: MORE } = useMenu();
  const moreActive = pathname !== null && MORE.some((m) => isActive(pathname, m.href));

  // Escape closes the sheet.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(undefined);
    window.addEventListener("keydown", onKey);
    sheet.current?.querySelector("a")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
      )}
      <nav aria-label={t("Menu utama", "Main menu")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
        {open && (
          <div ref={sheet} id="menu-lainnya" className="mx-3 mb-2 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-stone-200">
            <ul>
              {MORE.map((item) => {
                const active = pathname !== null && isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        "flex min-h-12 items-center rounded-xl px-4 text-base font-medium " +
                        (active ? "bg-emerald-50 text-emerald-900" : "text-stone-800 hover:bg-stone-50")
                      }
                    >
                      {t(item.label[0], item.label[1])}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-stone-200 px-4 pb-1 pt-3">
              <span className="text-sm text-stone-600">{t("Tampilan", "Appearance")}</span>
              <ThemeSwitch tone="card" />
            </div>
            <form action={logout} className="mt-2 border-t border-stone-200 pt-2">
              <button
                type="submit"
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-base font-medium text-stone-800 hover:bg-stone-50"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-stone-500" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 16l4-4-4-4M14 12H4" />
                </svg>
                {t("Keluar", "Log out")}
              </button>
            </form>
          </div>
        )}
        <ul className="grid grid-cols-4 border-t border-snow/10 bg-chrome pb-[env(safe-area-inset-bottom)]">
          {BAR.map((item) => {
            const active = pathname !== null && isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={"flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium " + (active ? "text-cream" : "text-chrome-ink/75")}
                >
                  <span aria-hidden="true" className={"h-1 w-6 rounded-full " + (active ? "bg-gold-500" : "bg-transparent")} />
                  {t(item.short[0], item.short[1])}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="menu-lainnya"
              onClick={() => setOpen(!open)}
              className={"flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs font-medium " + (open || moreActive ? "text-cream" : "text-chrome-ink/75")}
            >
              <span aria-hidden="true" className={"h-1 w-6 rounded-full " + (moreActive ? "bg-gold-500" : "bg-transparent")} />
              {open ? t("Tutup", "Close") : t("Lainnya", "More")}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
