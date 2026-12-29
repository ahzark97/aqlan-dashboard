"use client";

import { ThemeSwitch } from "@/components/theme-switch";
import { LogoutButton } from "@/components/logout-button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { PlanTag, ProTag } from "@/components/plan-tag";
import { isProPage } from "@/lib/plan";
import { useBlocked, useFree, useIsOwner, useManages, usePlan, useSeesMoney, useSeesReports, useT, useWaiting } from "@/components/lang-provider";
import {
  BedDouble,
  ChartColumn,
  LayoutDashboard,
  ListChecks,
  LogOut,
  House,
  Menu,
  MessageSquareText,
  ReceiptText,
  Settings,
  UserRound,
  Wallet,
  Wrench,
  X,
} from "lucide-react";

export const MENU = [
  { href: "/", label: ["Dashboard", "Dashboard"], short: ["Dashboard", "Dashboard"], icon: LayoutDashboard },
  { href: "/kamar", label: ["Kamar & Penghuni", "Rooms & Tenants"], short: ["Kamar", "Rooms"], icon: BedDouble },
  { href: "/pembayaran", label: ["Tagihan", "Bills"], short: ["Tagihan", "Bills"], icon: Wallet },
  { href: "/bill", label: ["Biaya operasional", "Operating costs"], short: ["Biaya", "Costs"], icon: ReceiptText },
  { href: "/fasilitas", label: ["Fasilitas", "Facilities"], short: ["Fasilitas", "Facilities"], icon: Wrench },
  { href: "/tugas", label: ["Tugas", "Tasks"], short: ["Tugas", "Tasks"], icon: ListChecks },
  { href: "/laporan", label: ["Laporan", "Reports"], short: ["Laporan", "Reports"], icon: ChartColumn },
  // "Data Kos" (the setup guide at /setup) isn't one-off: adding floors and
  // rooms, renaming rooms and per-room prices live there. Owners only.
  { href: "/setup", label: ["Data Kos", "Kos Details"], short: ["Data Kos", "Kos Details"], icon: House },
  { href: "/pesan", label: ["Pesan & email", "Messages & email"], short: ["Pesan", "Messages"], icon: MessageSquareText },
  { href: "/pengaturan", label: ["Pengaturan", "Settings"], short: ["Pengaturan", "Settings"], icon: Settings },
] as const;

// Pages staff can't open (they only show "no access") are left out of
// their menu. On phones the daily pages (with Biaya, when
// the person sees the money) sit in the bottom bar; the rest open from "Lainnya", which also holds the theme switch and Log out.
// Staff's everyday pages are Fasilitas and Tugas, so they take the money spots.
const OWNER_ONLY = new Set<string>(["/setup", "/pengaturan"]);
// Staff open these only when the owner allows it (Data Kos → Staf).
const MONEY = new Set<string>(["/pembayaran", "/bill"]);

function useMenu() {
  const owner = useIsOwner();
  const money = useSeesMoney(), manages = useManages(), reports = useSeesReports();
  const waiting = useWaiting();
  const all = MENU.filter((m) => (!waiting || m.href === "/" || m.href === "/setup") && (owner || !OWNER_ONLY.has(m.href)) && (money || !MONEY.has(m.href)) && (manages || m.href !== "/pesan") && (reports || m.href !== "/laporan"));
  const third = manages ? "/pembayaran" : "/fasilitas";
  const bar = all.filter((m) => waiting || m.href === "/" || m.href === "/kamar" || m.href === third || m.href === (manages ? "/bill" : "/tugas"));
  return { all, bar, more: all.filter((m) => !bar.some((b) => b.href === m.href)) };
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
  return useBlocked() ? null : <MenuList pathname={pathname} />;
}

export function MenuList({ pathname }: { pathname: string | null }) {
  const t = useT();
  const free = useFree();
  const { all } = useMenu();
  return (
    <nav aria-label={t("Menu utama", "Main menu")} className="h-full">
      {/* The rows share the height there is: roomy on a tall screen, closer on a
          short laptop, so the last one is in view without scrolling. */}
      <ul className="flex h-full flex-col">
        {all.map((item) => {
          const active = pathname !== null && isActive(pathname, item.href);
          // Daily pages first; "Data Kos" and Pengaturan (how the kos is set
          // up) sit apart under a small "Atur kos" label.
          const groupStart = item.href === "/setup";
          return (
            <Fragment key={item.href}>
              {groupStart && <li aria-hidden="true" className="shrink-0 px-3 pb-1 pt-3 text-xs font-semibold tracking-wide text-chrome-ink/50 [@media(max-height:700px)]:my-1 [@media(max-height:700px)]:h-px [@media(max-height:700px)]:overflow-hidden [@media(max-height:700px)]:bg-snow/10 [@media(max-height:700px)]:p-0 [@media(min-height:860px)]:pt-5">{t("Atur kos", "Set up")}</li>}
              <li className="flex max-h-[3.25rem] min-h-9 flex-1 flex-col py-[3px]">
              <Link
                href={item.href}
                data-menu={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "flex flex-1 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors " +
                  (active ? "bg-cream text-on-gold" : "text-chrome-ink/80 hover:bg-snow/10 hover:text-snow")
                }
              >
                <item.icon aria-hidden="true" className={"h-5 w-5 shrink-0 " + (active ? "text-gold-600" : "text-chrome-ink/60")} />
                {t(item.label[0], item.label[1])}
                {free && isProPage(item.href) && <ProTag className="ml-auto" />}
              </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}

// Phones: a bar floating at the bottom of the screen, within thumb reach.
export function BottomNav() {
  const pathname = usePathname();
  return useBlocked() ? null : <BottomBar pathname={pathname} />;
}

export function BottomBar({ pathname }: { pathname: string | null }) {
  const t = useT();
  const free = useFree();
  const plan = usePlan();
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
      <nav aria-label={t("Menu utama", "Main menu")} className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-linear-to-t from-stone-50 from-35% to-transparent px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-4 *:pointer-events-auto md:hidden">
        {open && (
          <div ref={sheet} id="menu-lainnya" className="mb-2 rounded-3xl bg-white p-2 shadow-xl ring-1 ring-stone-200">
            <ul className="grid grid-cols-2 gap-2">
              {MORE.map((item) => {
                const active = pathname !== null && isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        "relative flex min-h-14 items-center gap-3 rounded-2xl px-3.5 text-[0.9375rem] font-semibold ring-1 " +
                        (active ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-stone-50 text-stone-800 ring-stone-200 hover:bg-stone-100")
                      }
                    >
                      <item.icon aria-hidden="true" className={"h-5 w-5 " + (active ? "text-emerald-700" : "text-stone-500")} />
                      {t(item.label[0], item.label[1])}
                      {free && isProPage(item.href) && <ProTag className="absolute right-2 top-1.5" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 px-3 py-1">
              <span className="text-sm text-stone-600">{t("Tampilan", "Appearance")}</span>
              <ThemeSwitch tone="card" />
            </div>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <Link
                href="/akun"
                className="relative flex min-h-12 items-center justify-center gap-2 rounded-xl bg-stone-50 px-3 text-sm font-medium text-stone-800 ring-1 ring-stone-200 hover:bg-stone-100"
              >
                <UserRound className="h-4 w-4 text-stone-500" aria-hidden="true" />
                {t("Akun saya", "My account")}
                {plan && <span className="absolute -top-2 right-2 flex"><PlanTag plan={plan} /></span>}
              </Link>
              <LogoutButton className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-stone-50 px-3 text-sm font-medium text-stone-800 ring-1 ring-stone-200 hover:bg-stone-100">
                <LogOut className="h-4 w-4 text-stone-500" aria-hidden="true" />
                {t("Keluar", "Log out")}
              </LogoutButton>
            </div>
          </div>
        )}
        <ul className="flex rounded-3xl bg-chrome px-1 *:min-w-0 *:flex-1 shadow-[0_14px_30px_-12px_rgb(0_0_0/0.5)] ring-1 ring-snow/10">
          {BAR.map((item) => {
            const active = pathname !== null && isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  data-menu={item.href}
                  aria-current={active ? "page" : undefined}
                  className={"flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold min-[23rem]:text-xs " + (active ? "text-cream" : "text-chrome-ink/75")}
                >
                  <span aria-hidden="true" className={"relative flex h-7 w-12 items-center justify-center rounded-full " + (active ? "bg-gold-500/20" : "")}>
                    <item.icon className={"h-5 w-5 " + (active ? "text-gold-400" : "")} />
                    {free && isProPage(item.href) && <ProTag className="absolute -right-1.5 -top-0.5" />}
                  </span>
                  {t(item.short[0], item.short[1])}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              data-menu-more=""
              aria-expanded={open}
              aria-controls="menu-lainnya"
              onClick={() => setOpen(!open)}
              className={"flex min-h-16 w-full flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold min-[23rem]:text-xs " + (open || moreActive ? "text-cream" : "text-chrome-ink/75")}
            >
              <span aria-hidden="true" className={"flex h-7 w-12 items-center justify-center rounded-full " + (moreActive ? "bg-gold-500/20" : "")}>
                {open ? <X className="h-5 w-5" /> : <Menu className={"h-5 w-5 " + (moreActive ? "text-gold-400" : "")} />}
              </span>
              {open ? t("Tutup", "Close") : t("Lainnya", "More")}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
