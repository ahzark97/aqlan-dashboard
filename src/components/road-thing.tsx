// The 3D things beside a road, on the landing page and in Akun. Made in Blender
// (scripts/3d); each picture is square and stands on its bottom edge at x, y.
export type RoadKind = "lamp" | "bicycle" | "rack" | "scooter" | "mailbox" | "tree" | "gallon" | "pot" | "cat" | "cart" | "gas" | "bench" | "sign" | "sandals" | "parcel";
export type RoadSpot = { kind: RoadKind; x: number; y: number; size: number };

// Needed once in a drawing that has lamps.
export const LampLight = () => (
  <radialGradient id="lamp-pool">
    <stop offset="0" stopColor="#ffc978" stopOpacity=".42" />
    <stop offset=".5" stopColor="#ffb75e" stopOpacity=".13" />
    <stop offset="1" stopColor="#ffb75e" stopOpacity="0" />
  </radialGradient>
);

// At night the lamp is on: a soft halo and a pool of light on the ground
// (.lamp-pool), and the rest stands a little darker.
export function RoadThing({ kind, x, y, size: s }: RoadSpot) {
  const picture = <image href={`/landing/3d/road-${kind}.webp`} x={-s / 2} y={-s} width={s} height={s} className={kind === "lamp" ? undefined : "by-road"} />;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      {kind === "lamp" ? (
        <>
          <g className="lamp-pool">
            <ellipse cx={-s * 0.1} cy={s * 0.02} rx={s * 1.25} ry={s * 0.42} fill="url(#lamp-pool)" />
            <circle cx={-s * 0.08} cy={-s * 0.84} r={s * 0.72} fill="url(#lamp-pool)" />
          </g>
          <circle cx={-s * 0.08} cy={-s * 0.86} r={s * 0.24} className="moves twinkle fill-street-light" fillOpacity=".25" />
        </>
      ) : <ellipse cy={-s * 0.03} rx={s * 0.46} ry={s * 0.07} className="ground-shade" />}
      {picture}
    </g>
  );
}
