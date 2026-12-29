// What stands around the house on the first screen: the moon behind its roof
// (by day the sun), the roofs of the kampung further away with a few windows
// lit, and the light it throws on the ground. Drawn once, nothing moves, and it
// fades out before the words beside it. Put it right inside the box that holds
// the house. Colours: .hero-scene in globals.css.

// x, width, storeys. 0 is the middle of the house; it hides what is behind it.
type Roof = [number, number, number];
const FAR: Roof[] = [[-980, 120, 3], [-840, 150, 2], [-672, 96, 4], [-560, 140, 3], [-408, 110, 4], [-280, 150, 3], [-110, 120, 5], [30, 150, 4], [196, 104, 5], [316, 150, 3], [482, 110, 4], [606, 160, 2], [782, 110, 3], [906, 140, 2]];
const NEAR: Roof[] = [[-1010, 170, 1], [-800, 150, 2], [-610, 180, 1], [-436, 150, 2], [300, 150, 2], [470, 180, 1], [672, 150, 2], [850, 170, 1]];
const STOREY = 40;

function Row({ roofs, near }: { roofs: Roof[]; near?: boolean }) {
  return (
    <g className={near ? "hero-near" : "hero-far"}>
      {roofs.map(([x, w, storeys], i) => {
        const top = -storeys * STOREY - 18, cols = Math.floor((w - 16) / 32);
        return (
          <g key={x}>
            <path d={`M${x} 60V${top}h${w}V60Z`} />
            <path d={`M${x - 14} ${top}L${x + w / 2} ${top - w * 0.3}L${x + w + 14} ${top}Z`} />
            {Array.from({ length: storeys * cols }, (_, n) => x < 420 && (n * 5 + i * 3) % 7 === 0 && (
              <rect key={n} x={x + (w - cols * 32) / 2 + (n % cols) * 32 + 9} y={top + Math.floor(n / cols) * STOREY + 13} width="14" height="17" rx="2.5" className="hero-lit" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

export function HeroScene() {
  return (
    <svg aria-hidden="true" viewBox="-1000 -600 2000 760" className="hero-scene pointer-events-none absolute left-1/2 top-[-4%] -z-10 -mt-[4.34rem] w-[62rem] max-w-none -translate-x-1/2 lg:-mt-[6.16rem] lg:w-[88rem]">
      <defs>
        <radialGradient id="hero-halo">
          <stop offset="0" stopColor="var(--orb)" stopOpacity=".34" />
          <stop offset=".45" stopColor="var(--orb)" stopOpacity=".1" />
          <stop offset="1" stopColor="var(--orb)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-ground">
          <stop offset="0" stopColor="var(--pool)" stopOpacity=".5" />
          <stop offset="1" stopColor="var(--pool)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="-236" cy="-306" r="230" fill="url(#hero-halo)" />
      <circle cx="-236" cy="-306" r="46" className="hero-orb" />
      <g className="hero-roofs">
        <Row roofs={FAR} />
        <Row roofs={NEAR} near />
      </g>
      <ellipse cx="0" cy="92" rx="620" ry="66" fill="url(#hero-ground)" />
    </svg>
  );
}
