import type { CSSProperties } from "react";

// Each firefly: left %, top % of its place, size px, seconds for one round, way
// it wanders. Used on the landing page and behind the pages of Akun saya.
export type Fly = [number, number, number, number, 1 | 2 | 3];

export function Fireflies({ list, style }: { list: Fly[]; style?: CSSProperties }) {
  return (
    <div className="absolute inset-x-0" style={style}>
      {list.map(([x, y, size, every, way]) => (
        <span key={x} className="moves firefly" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationName: `wander-${way}`, animationDuration: `${every}s`, animationDelay: `-${(x * 7) % every}s` }}>
          <i className="moves" style={{ animationDuration: `${2.6 + (y % 5) * 0.5}s`, animationDelay: `-${(y * 3) % 5}s` }} />
        </span>
      ))}
    </div>
  );
}

const AROUND: Fly[] = [[7, 22, 4, 19, 2], [16, 74, 3, 23, 1], [38, 90, 3, 22, 3], [63, 12, 3, 21, 1], [72, 58, 4, 20, 2], [83, 32, 5, 18, 3], [90, 78, 4, 17, 1], [96, 48, 3, 22, 2]];

// Behind the pages opened from Akun saya: its light and the landing page's
// fireflies, nothing else (owner, 28 Dec 2026). No margin: a page's space-y
// would cut a strip off at the bottom.
export function AccountSky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 m-0! overflow-hidden">
      <div className="akun-sky absolute inset-0" />
      {/* .lit: the landing page's light, which the flies take their colour from */}
      <div className="lit absolute inset-0"><Fireflies list={AROUND} style={{ inset: 0 }} /></div>
    </div>
  );
}
