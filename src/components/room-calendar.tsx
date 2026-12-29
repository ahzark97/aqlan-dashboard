import Link from "next/link";
import { barsOf, freeToday, type Bar, type Stay, type View } from "@/lib/room-calendar";
import css from "./room-calendar.module.css";

// One line per room, days from left to right, always as wide as the screen:
// on a phone nothing has to be dragged sideways. Used by the page and by the
// sample Free owners see.
export type CalRoom = { code: string; stays: Stay[]; href?: string };
type Words = { free: string; until: (date: string) => string; from: (date: string) => string; kind: Record<Bar["kind"], string>; tick: (label: string) => string };

const LOOK: Record<Bar["kind"], string> = {
  lived: "bg-brand text-cream",
  booked: "bg-gold-100 text-gold-700 ring-1 ring-inset ring-gold-300",
  day: "bg-cat-pay text-cat-pay-ink ring-1 ring-inset ring-cat-pay-ink/30",
  closed: css.closed + " text-stone-700",
};

// onPick: the sample on the landing page chooses a room here instead of opening it.
export function RoomCalendar({ rooms, view, today, words: w, picked, onPick }: { rooms: CalRoom[]; view: View; today: string; words: Words; picked?: string; onPick?: (code: string) => void }) {
  const at = ((Date.parse(today) - Date.parse(view.from)) / 86_400_000 / view.days) * 100;
  const now = at >= 0 && at < 100, month = view.days < 40, step = 100 / view.days;
  return (
    <div className={css.board + " slab relative overflow-hidden rounded-2xl bg-white px-2 pb-2 sm:px-3 sm:pb-3"}>
      <div aria-hidden="true" className={css.line + " h-9 text-xs tabular-nums text-stone-500"}>
        <span />
        <span className="relative">
          {view.ticks.map((x, i) => {
            const isNow = month && now && i === Math.floor(at / step + 0.001);
            // every day has its place, but only some fit on a phone
            const quiet = month && !isNow && !(i === 0 || (i + 1) % 5 === 0);
            return (
              <span key={x.label} className={"absolute bottom-1.5 whitespace-nowrap text-center " + (month ? "-translate-x-1/2 " : "") + (isNow ? "z-10 rounded-full bg-gold-500 px-1.5 font-bold text-on-gold" : quiet ? (onPick ? "hidden" : "hidden lg:inline") : now && month && Math.abs(x.at - at) < step * 2.2 ? "max-lg:hidden" : "")}
                style={{ left: `${x.at + (month ? step / 2 : 0.4)}%` }}>{w.tick(x.label)}</span>
            );
          })}
        </span>
      </div>
      <ul>
        {rooms.map((r, n) => {
          const bars = barsOf(r.stays, view), free = freeToday(r.stays, today);
          const floor = n > 0 && rooms[n - 1].code.split("-")[0] !== r.code.split("-")[0];
          const inside = (
            <>
              <span className={"grid h-9 place-items-center rounded-lg font-display text-xs font-bold sm:text-sm " + (free ? "bg-white text-emerald-800 ring-1 ring-inset ring-stone-300" : "bg-emerald-100 text-emerald-800")}>{r.code}</span>
              <span className={css.track + " relative block h-9 overflow-hidden rounded-lg"} style={{ "--days": month ? view.days : 12 } as React.CSSProperties}>
                {bars.length === 0 && <span className="absolute inset-y-0 left-3 flex items-center text-xs text-stone-500 sm:text-sm">{w.free}</span>}
                {bars.map((b, i) => (
                  <span key={i} title={`${w.kind[b.kind]}${b.name ? `: ${b.name}` : ""}`} style={{ left: `${b.left}%`, width: `${b.width}%`, "--n": n } as React.CSSProperties}
                    className={`${css.bar} ${b.starts ? css.starts : ""} ${b.ends ? css.ends : css.goes} ${LOOK[b.kind]} absolute inset-y-1 flex items-center overflow-hidden whitespace-nowrap text-xs font-semibold sm:text-[0.8125rem]`}>
                    <span className="truncate px-2">{b.name || w.kind[b.kind]}</span>
                  </span>
                ))}
              </span>
              <span className="sr-only">
                {bars.length ? bars.map((b) => `${w.kind[b.kind]}${b.name ? ` ${b.name}` : ""}, ${w.from(b.from)}${b.until ? `, ${w.until(b.until)}` : ""}`).join("; ") : w.free}
              </span>
            </>
          );
          return (
            <li key={r.code} className={css.row + (floor ? " mt-2" : "")}>
              {onPick ? <button type="button" aria-pressed={r.code === picked} onClick={() => onPick(r.code)} className={css.line + " w-full rounded-xl text-left hover:bg-stone-50 " + (r.code === picked ? "outline-2 outline-gold-500" : "")}>{inside}</button> : r.href ? <Link href={r.href} className={css.line + " rounded-xl hover:bg-stone-50"}>{inside}</Link> : <span className={css.line}>{inside}</span>}
            </li>
          );
        })}
      </ul>
      {now && (
        <div aria-hidden="true" className={css.line + " pointer-events-none absolute inset-x-2 bottom-2 top-8 sm:inset-x-3 sm:bottom-3"}>
          <span />
          <span className="relative"><span className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-gold-500/70" style={{ left: `${at + step / 2}%` }} /></span>
        </div>
      )}
    </div>
  );
}
