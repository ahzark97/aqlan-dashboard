// Background for the login (and later sign-up) pages, as designed in Figma
// ("Login background"): a kos street at night with lit windows along the
// bottom, a soft glow behind the card and a few stars. Pure SVG, no images.
// Buildings are a darker shade of the page colour, so it follows light and
// dark mode; the lit windows stay warm gold in both.

// [x, width, floors] on a 1440-wide street.
const BUILDINGS: [number, number, number][] = [
  [-20, 170, 4], [160, 130, 3], [300, 200, 5], [510, 140, 2], [660, 120, 2],
  [790, 150, 2], [950, 190, 5], [1150, 140, 3], [1300, 170, 4],
];
const STARS: [number, number][] = [[0.12, 0.1], [0.3, 0.05], [0.72, 0.08], [0.88, 0.16], [0.55, 0.03], [0.06, 0.3], [0.93, 0.36]];
const FLOOR = 34;
const ROOF = 26;
const H = 230;
const lit = (i: number, j: number) => (i * 7 + j * 13) % 5 === 0 || (i * 3 + j * 5) % 7 === 1;

export function AuthBackdrop() {
  const shapes: React.ReactNode[] = [];
  BUILDINGS.forEach(([x, w, floors], bi) => {
    const h = floors * FLOOR + 10;
    const top = H - h;
    const rw = w + 12;
    shapes.push(
      <g key={`b${bi}`}>
        <rect x={x} y={top} width={w} height={h} className="fill-black/35" />
        <path d={`M${x - 6} ${top + 1} L${x - 6 + rw / 2} ${top - ROOF + 2} L${x - 6 + rw} ${top + 1} Z`} className="fill-black/35" />
        <path
          d={`M${x - 6} ${top + 1} L${x - 6 + rw / 2} ${top - ROOF + 2} L${x - 6 + rw} ${top + 1}`}
          fill="none"
          stroke="#c99a46"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>,
    );
    const cols = Math.max(1, Math.floor((w - 16) / 30));
    const gap = (w - cols * 16) / (cols + 1);
    for (let f = 0; f < floors; f++)
      for (let c = 0; c < cols; c++) {
        const on = lit(bi + f, c);
        shapes.push(
          <rect
            key={`w${bi}-${f}-${c}`}
            x={x + gap + c * (16 + gap)}
            y={top + 10 + f * FLOOR}
            width="16"
            height="20"
            rx="2"
            fill={on ? "#f2c36b" : "#d3e7e5"}
            fillOpacity={on ? 0.9 : 0.07}
            filter={on ? "url(#auth-window-glow)" : undefined}
          />,
        );
      }
  });

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* lighter at the top, like the evening sky */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] to-transparent" />
      {/* soft glow behind the card */}
      <div className="absolute left-1/2 top-[12%] h-[70%] w-[90%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(92,158,153,0.22),transparent)]" />
      {STARS.map(([sx, sy]) => (
        <span key={`${sx}`} className="absolute h-[3px] w-[3px] rounded-full bg-cream/50" style={{ left: `${sx * 100}%`, top: `${sy * 100}%` }} />
      ))}
      <svg
        viewBox={`0 0 1440 ${H}`}
        className="absolute bottom-0 left-1/2 h-auto w-[max(100%,900px)] -translate-x-1/2"
        preserveAspectRatio="xMidYMax meet"
      >
        <defs>
          <filter id="auth-window-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {shapes}
        <rect x="0" y={H - 6} width="1440" height="6" fill="#c99a46" fillOpacity="0.25" />
      </svg>
    </div>
  );
}
