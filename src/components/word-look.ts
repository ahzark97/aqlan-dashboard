import {
  AirVent, Armchair, BedDouble, BriefcaseMedical, Bug, Cctv, DoorClosed, Droplets, Fan, FileCheck2, FireExtinguisher, Flame, Flower2, GlassWater, Globe,
  Hammer, KeyRound, Landmark, Lightbulb, Mail, Megaphone, PaintRoller, Printer, Refrigerator, Shirt, ShieldCheck, Smartphone, Sparkles, SquareParking,
  Trash2, Truck, Tv, Umbrella, Utensils, Wallet, WashingMachine, Wifi, Wrench, Zap, type LucideIcon,
} from "lucide-react";

export type Look = { Icon: LucideIcon; tone: string };

const POWER = "bg-cat-power text-cat-power-ink", NET = "bg-cat-net text-cat-net-ink", WATER = "bg-cat-water text-cat-water-ink";
const PAY = "bg-cat-pay text-cat-pay-ink", ONLINE = "bg-cat-online text-cat-online-ink", OTHER = "bg-cat-other text-cat-other-ink";

// An icon and colour for anything the owner names: a cost type, a service, an
// online subscription, an item in a room. Picked from the words in the name,
// in Indonesian or English, so there is nothing to choose or upload. The
// first match wins: exact things first, general words ("servis") last.
const WORDS: [RegExp, LucideIcon, string][] = [
  [/legal|\b(izin|perizinan|permit|surat|notaris|kontrak|contract)\b/i, FileCheck2, ONLINE],
  [/\b(pajak|pbb|tax|bank|cicilan|kpr|loan)\b/i, Landmark, POWER],
  [/asuransi|insurance/i, Umbrella, WATER],
  [/cctv|kamera|camera/i, Cctv, WATER],
  [/\b(apar|pemadam|fire extinguisher)\b/i, FireExtinguisher, PAY],
  [/aman|satpam|secur|ronda|guard/i, ShieldCheck, WATER],
  [/sampah|rubbish|garbage|trash/i, Trash2, NET],
  [/galon|gallon|minum|dispenser/i, GlassWater, WATER],
  [/mesin cuci|washing machine/i, WashingMachine, NET],
  [/laundry|cuci|setrika|jemur/i, Shirt, NET],
  [/\b(ac|air ?con|freon)\b/i, AirVent, NET],
  [/\b(gas|lpg|elpiji|kompor|stove)\b/i, Flame, PAY],
  [/\bpest\b|hama\b|rayap|kecoa|tikus|fogging/i, Bug, ONLINE],
  [/kipas|\bfan\b/i, Fan, NET],
  [/lampu|\blamp|bohlam|\blights?\b/i, Lightbulb, POWER],
  [/listrik|electric|genset|\b(pln|token)\b/i, Zap, POWER],
  [/wi-?fi|internet|router|modem/i, Wifi, NET],
  [/toren|tangki|\btank\b|pompa|\bpump\b|sumur|\bair\b|\bwater\b/i, Droplets, WATER],
  [/\b(cat|paint|painting|dinding)\b/i, PaintRoller, PAY],
  [/atap|\broof|bocor|renov|bangunan|tukang/i, Hammer, OTHER],
  [/pipa|ledeng|plumb|\bwc\b|kran|keran/i, Wrench, NET],
  [/kasur|ranjang|tempat tidur|\bbed\b|bantal|sprei/i, BedDouble, ONLINE],
  [/kursi|sofa|chair|bangku/i, Armchair, PAY],
  [/kulkas|fridge|refrigerator/i, Refrigerator, NET],
  [/\b(tv|televisi|television)\b/i, Tv, OTHER],
  [/kunci|gembok|\b(keys?|locks?)\b/i, KeyRound, POWER],
  [/pintu|pagar|\b(door|gate)\b/i, DoorClosed, OTHER],
  [/taman\b|kebun|tanaman|garden|plants?\b/i, Flower2, NET],
  [/parkir|parking/i, SquareParking, WATER],
  [/makan|catering|katering|dapur|kitchen|\bfood\b/i, Utensils, PAY],
  [/iklan|promosi|marketing|\bads?\b/i, Megaphone, PAY],
  [/e-?mail/i, Mail, ONLINE],
  [/pulsa|telepon|\bphone\b/i, Smartphone, ONLINE],
  [/domain|hosting|website|server|cloud|aplikasi|software|langganan|subscription|\bapps?\b/i, Globe, ONLINE],
  [/gaji|salary|bonus|\bthr\b|upah/i, Wallet, PAY],
  [/transport|bensin|ojek|ongkir|\b(kirim|kurir|delivery)\b/i, Truck, OTHER],
  [/\b(obat|p3k|first aid)\b/i, BriefcaseMedical, PAY],
  [/fotokopi|kertas|print|alat tulis/i, Printer, OTHER],
  [/bersih|clean|\b(sapu|pel)\b/i, Sparkles, POWER],
  [/servis|service|perbaikan|perawatan|repair|maintenance/i, Wrench, OTHER],
];

export function wordLook(name: string): Look | null {
  const hit = WORDS.find(([re]) => re.test(name));
  return hit ? { Icon: hit[1], tone: hit[2] } : null;
}
