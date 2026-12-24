// The small things standing along Kozin's streets: beside the road on the
// landing page and between the houses of the moving street. Each is drawn on
// the ground at 0,0, about 60 to 95 tall, in the street's own colours.
export type ThingKind = "tree" | "lamp" | "scooter" | "laundry" | "sign" | "mailbox" | "cat" | "house";

const DRAWN: Record<ThingKind, React.ReactNode> = {
  tree: (
    <>
      <rect x="-4" y="-28" width="8" height="28" rx="2" className="fill-tree-trunk" />
      <circle cx="-15" cy="-40" r="21" className="fill-tree" />
      <circle cx="16" cy="-42" r="20" className="fill-tree" />
      <circle cy="-60" r="25" className="fill-tree-top" />
    </>
  ),
  lamp: (
    <>
      <circle cx="24" cy="-80" r="24" className="moves twinkle fill-street-light" fillOpacity=".22" />
      <path d="M0 0V-78Q0-92 13-92H24" className="stroke-tree-trunk" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M-9 0V-7H9V0Z" className="fill-tree-trunk" />
      <circle cx="24" cy="-82" r="6" className="fill-street-light" />
      <path d="M12-84L18-95H30L36-84Z" className="fill-gold-500" />
    </>
  ),
  scooter: (
    <>
      <path d="M-34-15C-35-30-26-35-12-35H-3L3-17H13L22-47 28-45 22-11H-4Z" className="fill-gold-500" />
      <path d="M23-46L13-53M23-46L30-52" className="stroke-tree-trunk" strokeWidth="4" strokeLinecap="round" />
      <rect x="-33" y="-41" width="30" height="7" rx="3.5" className="fill-tree-trunk" />
      <circle cx="29" cy="-42" r="4" className="fill-street-light" />
      <circle cx="-22" cy="-10" r="10" className="fill-tree-trunk" />
      <circle cx="25" cy="-10" r="10" className="fill-tree-trunk" />
      <circle cx="-22" cy="-10" r="4" className="fill-street-light" />
      <circle cx="25" cy="-10" r="4" className="fill-street-light" />
    </>
  ),
  laundry: (
    <>
      <path d="M-44 0V-64M44 0V-64" className="stroke-tree-trunk" strokeWidth="5" strokeLinecap="round" />
      <path d="M-44-60Q0-50 44-60" className="stroke-tree-trunk" strokeWidth="2" fill="none" />
      <path d="M-32-57L-25-56Q-21-51-17-55L-10-54-4-43-11-39V-24H-31V-41L-38-45Z" className="fill-street-light" />
      <path d="M0-54H13V-27H0Z" className="fill-tree-top" />
      <path d="M19-55L36-58 38-24H31L28-44 26-24H19Z" className="fill-gold-500" />
    </>
  ),
  sign: (
    <>
      <path d="M0 0V-80" className="stroke-tree-trunk" strokeWidth="6" strokeLinecap="round" />
      <path d="M-32-76H26L40-61 26-46H-32Z" className="fill-gold-500" strokeLinejoin="round" />
      <path d="M-14-52V-62L-3-71 8-62V-52H1V-59H-7V-52Z" className="fill-street-near" />
    </>
  ),
  mailbox: (
    <>
      <path d="M0 0V-36" className="stroke-tree-trunk" strokeWidth="6" strokeLinecap="round" />
      <path d="M-22-34V-48A12 12 0 0 1-10-60H14A12 12 0 0 1 26-48V-34Z" className="fill-tree-top" />
      <path d="M-22-34V-48A12 12 0 0 1 2-48V-34Z" className="fill-tree" />
      <path d="M-15-46H-5" className="stroke-street-light" strokeWidth="3" strokeLinecap="round" />
      <path d="M16-50V-76H28V-67H20" className="fill-gold-500 stroke-gold-500" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  cat: (
    <>
      <path d="M11-4C28-3 27-20 21-26" className="moves tail stroke-gold-500" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M-13 0C-17-16-13-26-7-31-12-36-12-44-10-52L-3-46H5L12-52C14-44 14-36 9-31 16-24 18-12 14 0Z" className="fill-gold-500" />
      <ellipse cx="1" cy="-11" rx="7" ry="10" className="fill-street-light" />
      <path d="M-2-46V-43M1-46V-42M4-46V-43" className="stroke-tree-trunk" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="-4" cy="-38" r="1.8" className="moves blink fill-street-off" />
      <circle cx="6" cy="-38" r="1.8" className="moves blink fill-street-off" />
      <path d="M-1-34Q0-32.500 1-34 2-32.500 3-34" className="stroke-street-off" strokeWidth="1.1" strokeLinecap="round" fill="none" />
    </>
  ),
  house: (
    <>
      <path d="M-42 0V-46L0-74 42-46V0Z" className="fill-street-near" />
      <path d="M-52-43 0-78 52-43" className="stroke-gold-500" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M-31-34h14v14h-14zM17-34h14v14H17z" className="fill-street-light" />
      <path d="M-9 0v-18a9 9 0 0 1 18 0V0Z" className="fill-gold-500" />
    </>
  ),
};

export function Thing({ kind, x, y, size, faded }: { kind: ThingKind; x: number; y: number; size: number; faded?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} opacity={faded ? 0.7 : undefined}>
      {DRAWN[kind]}
    </g>
  );
}
