import qrcode from "qrcode-generator";
import { Banknote, Bike, Biohazard, Cctv, ChefHat, Cigarette, Clock, DoorClosed, Droplets, Fan, Flame, Hand, Heart, KeyRound, Lightbulb, Lock, Package, PawPrint, Phone, Plug, Refrigerator, ShowerHead, Sparkles, Toilet, Trash2, Users, Utensils, VolumeX, WashingMachine, Wifi, type LucideIcon } from "lucide-react";
import { fitBody, fitText, readable, wifiCode, landscape, type IconName, type Measure, type Poster } from "@/lib/poster";

const ICON: Record<Exclude<IconName, "shoe">, LucideIcon> = { container: Utensils, fridge: Refrigerator, trash: Trash2, toilet: Toilet, water: Droplets, shower: ShowerHead, clean: Sparkles, smoke: Cigarette, quiet: VolumeX, clock: Clock, lock: Lock, key: KeyRound, light: Lightbulb, plug: Plug, fire: Flame, pet: PawPrint, guests: Users, money: Banknote, cctv: Cctv, wifi: Wifi, bike: Bike, laundry: WashingMachine, hand: Hand, door: DoorClosed, mold: Biohazard, cook: ChefHat, package: Package, heart: Heart, fan: Fan };

export function PosterIcon({ name, x, y, size, color }: { name: IconName; x?: number; y?: number; size: number; color?: string }) {
  if (name === "shoe")
    return (
      <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" fill={color ?? "currentColor"} aria-hidden="true">
        <path d="M2.2 17.2c-.2-4 .6-7.600 2.300-10.200 2.200 1 3.800 2.400 6.200 3.500 2.700 1.200 6.200.9 8.900 2.200 1.500.7 2.200 1.700 2.200 2.800v1.700Z" /><rect x="2.200" y="17.900" width="19.600" height="1.900" rx=".4" />
      </svg>
    );
  const I = ICON[name];
  return <I x={x} y={y} width={size} height={size} color={color ?? "currentColor"} strokeWidth={1.9} aria-hidden="true" />;
}

const RED = "#b9302a";

// A round picture: on the main colour, or red with a bar through it for "don't".
function Badge({ name, no, cx, cy, r, main, onMain }: { name: IconName; no: boolean; cx: number; cy: number; r: number; main: string; onMain: string }) {
  const size = r * (no ? 1.24 : 1.12), bar = r * 0.14;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={no ? "#ffffff" : main} />
      <PosterIcon name={name} x={cx - size / 2} y={cy - size / 2} size={size} color={no ? readable(main, "#ffffff", 4) : onMain} />
      {no && (
        <>
          <line x1={cx - r * 0.63} y1={cy + r * 0.63} x2={cx + r * 0.63} y2={cy - r * 0.63} stroke="#ffffff" strokeWidth={bar * 1.45} />
          <line x1={cx - r * 0.66} y1={cy + r * 0.66} x2={cx + r * 0.66} y2={cy - r * 0.66} stroke={RED} strokeWidth={bar} />
          <circle cx={cx} cy={cy} r={r - bar / 2} fill="none" stroke={RED} strokeWidth={bar} />
        </>
      )}
    </g>
  );
}

export type SheetKos = { guest?: boolean; name: string; logo: string | null };
type Props = { p: Poster; kos: SheetKos; measure: Measure; font: string };

// One A4 page as a drawing, in tenths of a millimetre. The same drawing is the
// preview, the print and the picture.
export function PosterSheet({ p, kos, measure, font, className }: Props & { className?: string }) {
  const [w, h] = landscape(p.kind) ? [2970, 2100] : [2100, 2970];
  const { main, accent, paper } = p.colors;
  const c = { main, paper, onMain: readable(paper, main, 4.5), accent: readable(accent, main), ink: readable(main, paper, 4.5) };
  const body = { rules: Rules, text: Body, wifi: WifiCard, sign: Sign, rent: Rent }[p.kind];
  const Part = body;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} className={className} fontFamily={font} role="img" aria-label={[p.title, p.title2, p.lines].join(" ").trim()}>
      <rect width={w} height={h} fill={paper} />
      <Part p={p} kos={kos} measure={measure} font={font} c={c} w={w} h={h} />
      {kos.guest && <text x={w - (p.kind === "rent" ? 90 : 60)} y={h - (p.kind === "rent" ? 85 : p.kind === "sign" ? 15 : 22)} fontSize={26} fontWeight={600} textAnchor="end" fill={p.kind === "rent" ? c.onMain : p.kind === "sign" && p.stripes ? c.onMain : c.ink}>Dibuat di kozin.id</text>}
    </svg>
  );
}
type Part = Props & { c: { main: string; paper: string; onMain: string; accent: string; ink: string }; w: number; h: number };

// The coloured top: two words large, and the kos's own logo or name beside it.
function Head({ p, kos, measure, c, w, tall }: Part & { tall: number }) {
  const room = kos.logo || kos.name ? w * 0.7 : w, one = !p.title || !p.title2;
  const size = Math.min(tall * (one ? 0.42 : 0.33), ...[p.title, p.title2].filter(Boolean).map((t) => fitText(t, { width: room - 260, size: 260, least: 60, most: 1 }, measure).size));
  const name = kos.name ? fitText(kos.name, { width: w - room - 110, size: 84, least: 34, most: 3 }, measure) : null;
  const pic = Math.min(tall * 0.5, 280), mid = room + (w - room) / 2;
  return (
    <g>
      <rect width={w} height={tall} fill={c.main} />
      {room < w && <path d={`M${room} -3H${w}V${tall + 3}H${room + 140}V${tall}A140 140 0 0 1 ${room} ${tall - 140}Z`} fill={c.paper} />}
      <g fontWeight={800} fontSize={size}>
        {p.title && <text x={130} y={tall / 2 + (one ? size * 0.34 : -size * 0.12)} fill={c.onMain}>{p.title}</text>}
        {p.title2 && <text x={130} y={tall / 2 + (one ? size * 0.34 : size * 0.92)} fill={c.accent}>{p.title2}</text>}
      </g>
      {kos.logo ? (
        <>
          <image href={kos.logo} x={mid - pic / 2} y={(tall - pic - (name ? name.lines.length * name.size * 1.1 : 0)) / 2} width={pic} height={pic} preserveAspectRatio="xMidYMid meet" />
          {name && name.lines.map((l, i) => <text key={i} x={mid} y={(tall + pic - name.lines.length * name.size * 1.1) / 2 + name.size * (1.15 + i * 1.1)} fontSize={name.size} fontWeight={700} textAnchor="middle" fill={c.ink}>{l}</text>)}
        </>
      ) : (
        name && name.lines.map((l, i) => <text key={i} x={mid} y={tall / 2 + name.size * (0.35 + (i - (name.lines.length - 1) / 2) * 1.12)} fontSize={name.size} fontWeight={800} textAnchor="middle" fill={c.ink}>{l}</text>)
      )}
    </g>
  );
}

function Rules(props: Part) {
  const { p, measure, c, w, h } = props, n = p.rules.length, tall = n > 6 ? 460 : 580;
  const cols = n === 1 ? 1 : 2, rows = Math.max(1, Math.ceil(n / cols)), top = tall + 70, cell = (h - top - 60) / rows, wide = w / cols;
  // One text size for all of them, so it looks like one poster.
  const size = Math.min(...p.rules.map((x) => fitText(x.text || " ", { width: wide - 170, size: rows > 3 ? 62 : 78, least: 34, most: rows > 3 ? 2 : 3 }, measure).size), 200);
  const most = Math.max(1, ...p.rules.map((x) => fitText(x.text, { width: wide - 170, size, least: size, most: rows > 3 ? 2 : 3 }, measure).lines.length));
  const r = Math.min(wide * 0.37, (cell - size * (0.8 + most * 1.16 + (p.rules.some((x) => x.small) ? 0.7 : 0.35))) / 2);
  return (
    <>
      <Head {...props} tall={tall} />
      {p.rules.map((x, i) => {
        const last = i === n - 1 && n % 2 === 1 && cols === 2;
        const cx = last ? w / 2 : wide * (i % cols) + wide / 2, y = top + cell * Math.floor(i / cols);
        const text = fitText(x.text, { width: wide - 170, size, least: size, most: rows > 3 ? 2 : 3 }, measure), small = x.small ? fitText(x.small, { width: wide - 120, size: size * 0.62, least: 24, most: 1, bold: false }, measure) : null;
        return (
          <g key={i}>
            <Badge name={x.icon} no={x.no} cx={cx} cy={y + r} r={r} main={c.main} onMain={c.onMain} />
            {text.lines.map((l, k) => <text key={k} x={cx} y={y + 2 * r + size * (1.25 + k * 1.16)} fontSize={size} fontWeight={700} textAnchor="middle" fill={c.ink}>{l}</text>)}
            {small && <text x={cx} y={y + 2 * r + size * (1.25 + text.lines.length * 1.16) - size * 0.2} fontSize={small.size} textAnchor="middle" fill={c.ink}>{small.lines[0]}</text>}
          </g>
        );
      })}
    </>
  );
}

export const bodyFit = (body: string, measure: Measure) => fitBody(body, { width: 2100 - 260, height: 2970 - 420 - 150, size: 60, least: 27, indent: 1.75 }, measure);
function Body(props: Part) {
  const { p, measure, c } = props, tall = 420, f = bodyFit(p.body, measure), left = 130, step = f.size * 1.32;
  const indent = f.paras.some((x) => x.number) ? f.size * 1.75 : 0, gap = measure(" ", f.size, false);
  // where each paragraph starts
  const starts = f.paras.reduce<number[]>((a, x) => [...a, a[a.length - 1] + x.lines.length * step + f.size * 0.6], [tall + 90 + f.size * 0.8]);
  return (
    <>
      <Head {...props} tall={tall} />
      <g fontSize={f.size} fill={c.ink}>
        {f.paras.map((x, i) => (
          <g key={i}>
            {x.number && <text x={left} y={starts[i]} fontWeight={800}>{x.number}</text>}
            {x.lines.map((line, k) => {
              const at = line.reduce<number[]>((a, word) => [...a, a[a.length - 1] + measure(word.text, f.size, word.bold) + gap], [left + indent]);
              return line.map((word, j) => <text key={`${k}-${j}`} x={at[j]} y={starts[i] + k * step} fontWeight={word.bold ? 800 : 500}>{word.text}</text>);
            })}
          </g>
        ))}
      </g>
    </>
  );
}

function WifiCard(props: Part) {
  const { p, measure, c, w } = props, tall = 580, side = 1050, x0 = (w - side) / 2, y0 = tall + 220;
  const name = fitText(p.network || "…", { width: w - 300, size: 130, least: 50, most: 1 }, measure), pass = fitText(p.password || "-", { width: w - 300, size: 130, least: 44, most: 1 }, measure);
  const qr = p.network ? qrcode(0, "M") : null;
  if (qr) { qr.addData(wifiCode(p.network, p.password), "Byte"); qr.make(); }
  const n = qr?.getModuleCount() ?? 1, cell = side / n;
  let d = "";
  if (qr) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  const row = (label: string, f: { size: number; lines: string[] }, y: number) => (
    <>
      <text x={w / 2} y={y} fontSize={56} textAnchor="middle" fill={c.ink}>{label}</text>
      <text x={w / 2} y={y + 60 + f.size * 0.8} fontSize={f.size} fontWeight={800} textAnchor="middle" fill={c.ink}>{f.lines[0]}</text>
    </>
  );
  return (
    <>
      <Head {...props} tall={tall} />
      <text x={w / 2} y={tall + 150} fontSize={64} fontWeight={600} textAnchor="middle" fill={c.ink}>Arahkan kamera HP ke kotak ini</text>
      <rect x={x0 - 60} y={y0 - 10} width={side + 120} height={side + 120} rx={50} fill="#ffffff" />
      <path d={d} transform={`translate(${x0} ${y0 + 50}) scale(${cell})`} fill="#111111" shapeRendering="crispEdges" />
      {row("Nama WiFi", name, y0 + side + 230)}
      {row("Kata sandi", pass, y0 + side + 480)}
    </>
  );
}

// Slanted bars, as on the floor of a workshop.
function Stripes({ y, w, h, a, b }: { y: number; w: number; h: number; a: string; b: string }) {
  const step = 170;
  return (
    <svg x={0} y={y} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <rect width={w} height={h} fill={a} />
      {Array.from({ length: Math.ceil((w + h) / (step * 2)) + 1 }, (_, i) => <path key={i} d={`M${i * step * 2} 0h${step}l${-h} ${h}h${-step}z`} fill={b} />)}
    </svg>
  );
}

function Sign({ p, measure, c, w, h }: Part) {
  const band = p.stripes ? 185 : 0, lines = p.lines.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 4), room = h - band * 2 - 260;
  const r = Math.min(430, room / 2), x = 190 + r * 2 + 130, size = Math.min(room / (lines.length * 1.08 + (p.sub ? 0.5 : 0)), 420, ...lines.map((l) => fitText(l, { width: w - x - 140, size: 420, least: 60, most: 1 }, measure).size));
  const sub = p.sub ? fitText(p.sub, { width: w - x - 140, size: size * 0.42, least: 40, most: 1 }, measure) : null;
  const tall = lines.length * size * 1.08 + (sub ? sub.size * 1.5 : 0), top = (h - tall) / 2;
  return (
    <>
      {band > 0 && <><Stripes y={0} w={w} h={band} a={c.main} b={p.colors.accent} /><Stripes y={h - band} w={w} h={band} a={c.main} b={p.colors.accent} /></>}
      {!band && <rect x={45} y={45} width={w - 90} height={h - 90} rx={70} fill="none" stroke={c.ink} strokeWidth={36} />}
      <Badge name={p.icon} no={p.no} cx={190 + r} cy={h / 2} r={r} main={c.main} onMain={c.onMain} />
      {lines.map((l, i) => <text key={i} x={x} y={top + size * (0.86 + i * 1.08)} fontSize={size} fontWeight={800} fill={p.no && i > 0 ? readable(RED, c.paper) : c.ink}>{l}</text>)}
      {sub && <text x={x} y={top + lines.length * size * 1.08 + sub.size * 1.05} fontSize={sub.size} fontWeight={700} fill={c.ink}>{sub.lines[0]}</text>}
    </>
  );
}

function Rent({ p, measure, c, w, h }: Part) {
  const lines = p.lines.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3), foot = p.phone ? 620 : 0, room = h - foot - 260;
  const size = Math.min((room - (p.sub ? 260 : 0)) / Math.max(1, lines.length * 1.06), 460, ...lines.map((l) => fitText(l, { width: w - 400, size: 460, least: 80, most: 1 }, measure).size));
  const sub = p.sub ? fitText(p.sub, { width: w - 400, size: 230, least: 70, most: 1 }, measure) : null;
  const tall = lines.length * size * 1.06 + (sub ? sub.size * 1.35 : 0), top = 57 + (h - foot - 57 - tall) / 2;
  const phone = fitText(p.phone || " ", { width: w - 740, size: 270, least: 70, most: 1 }, measure);
  return (
    <>
      {lines.map((l, i) => <text key={i} x={200} y={top + size * (0.84 + i * 1.06)} fontSize={size} fontWeight={800} fill={c.ink}>{l}</text>)}
      {sub && <text x={200} y={top + lines.length * size * 1.06 + sub.size} fontSize={sub.size} fontWeight={800} fill={c.ink}>{sub.lines[0]}</text>}
      {foot > 0 && (
        <>
          <rect x={0} y={h - foot} width={w} height={foot} fill={c.main} />
          <circle cx={370} cy={h - foot / 2 - 15} r={165} fill={c.accent} />
          <Phone x={285} y={h - foot / 2 - 100} width={170} height={170} color={readable(c.main, c.accent, 4)} fill={readable(c.main, c.accent, 4)} strokeWidth={0.5} />
          <text x={620} y={h - foot / 2 - 130} fontSize={92} fontWeight={700} fill={c.onMain}>Hubungi</text>
          <text x={612} y={h - foot / 2 + 110} fontSize={phone.size} fontWeight={800} fill={c.onMain}>{phone.lines[0]}</text>
        </>
      )}
      <rect x={28} y={28} width={w - 56} height={h - 56} fill="none" stroke={c.main} strokeWidth={57} />
    </>
  );
}
