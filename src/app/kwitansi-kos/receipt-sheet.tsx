import { fitText, type Measure } from "@/lib/poster";
import { amountText, dateText, wordsText, type Receipt } from "@/lib/receipt";

const TEAL = "#0d4a4d", GOLD = "#dba052", PAPER = "#fdfaf3", INK = "#17302f", SOFT = "#5c6e6b";

// One A5 page lying down, in tenths of a millimetre: preview, print and picture.
export function ReceiptSheet({ r, credit, measure, font, className }: { r: Receipt; credit: boolean; measure: Measure; font: string; className?: string }) {
  const w = 2100, h = 1480, left = 120, col = 560;
  const kos = fitText(r.kos || "Nama kos", { width: 1000, size: 92, least: 40, most: 1 }, measure);
  const line = (y: number, label: string, value: string, most = 1) => {
    const f = fitText(value || "…", { width: w - col - 150, size: 52, least: 30, most, bold: true }, measure);
    return (
      <g key={label}>
        <text x={left} y={y} fontSize={42} fill={SOFT}>{label}</text>
        {f.lines.map((l, i) => <text key={i} x={col} y={y + i * f.size * 1.2} fontSize={f.size} fontWeight={700} fill={INK}>{l}</text>)}
        <line x1={col} x2={w - left} y1={y + (f.lines.length - 1) * f.size * 1.2 + 24} y2={y + (f.lines.length - 1) * f.size * 1.2 + 24} stroke={SOFT} strokeOpacity={0.35} strokeWidth={3} strokeDasharray="4 10" />
      </g>
    );
  };
  const amount = fitText(amountText(r.amount), { width: 760, size: 96, least: 48, most: 1 }, measure);
  const by = fitText(r.by || " ", { width: 560, size: 46, least: 28, most: 1 }, measure);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} className={className} fontFamily={font} role="img" aria-label={`Kwitansi ${r.no}`}>
      <rect width={w} height={h} fill={PAPER} />
      <rect width={w} height={270} fill={TEAL} />
      <rect y={270} width={w} height={14} fill={GOLD} />
      <text x={left} y={118} fontSize={44} fontWeight={600} fill={GOLD}>Kwitansi pembayaran</text>
      <text x={left} y={212} fontSize={kos.size} fontWeight={800} fill={PAPER}>{kos.lines[0]}</text>
      <text x={w - left} y={118} fontSize={40} textAnchor="end" fill={PAPER} opacity={0.8}>No.</text>
      <text x={w - left} y={200} fontSize={56} fontWeight={700} textAnchor="end" fill={PAPER}>{r.no}</text>
      {line(420, "Sudah terima dari", r.from)}
      {line(540, "Uang sejumlah", wordsText(r.amount), 2)}
      {line(730, "Untuk pembayaran", r.what, 2)}
      {line(920, "Cara bayar", r.method)}
      <rect x={left} y={1060} width={860} height={190} rx={36} fill={TEAL} />
      <text x={left + 50} y={1155 + amount.size * 0.35} fontSize={amount.size} fontWeight={800} fill={PAPER}>{amount.lines[0]}</text>
      <text x={1640} y={1080} fontSize={42} textAnchor="middle" fill={INK}>{dateText(r.date)}</text>
      <line x1={1340} x2={1940} y1={1300} y2={1300} stroke={INK} strokeWidth={4} />
      <text x={1640} y={1362} fontSize={by.size} fontWeight={700} textAnchor="middle" fill={INK}>{by.lines[0]}</text>
      {credit && <text x={left} y={1410} fontSize={30} fill={SOFT}>Dibuat di kozin.id</text>}
    </svg>
  );
}
