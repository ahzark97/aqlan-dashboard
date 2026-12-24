// A small 3D picture, made in Blender (scripts/3d/icons.py). Always beside
// words that say the same, so it has no text of its own.
export function Pic({ name, className }: { name: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/landing/3d/${name}.webp`} alt="" width={64} height={64} loading="lazy" decoding="async" draggable={false} className={className} />;
}
