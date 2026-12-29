// The kind of work a task is, guessed from its title: the first word that says
// something wins, so "Bayar servis AC" is finance. The form shows the guess.
export type Job = "clean" | "money" | "home" | "repair";

const WORDS: Record<Job, string> = {
  clean: "bersih|sapu|pel|sampah|cuci|lap|sikat|sprei|siapkan kamar|kamar mandi|disinfek|clean|sweep|mop|trash|rubbish|garbage|wash|laundry",
  money: "bayar|tagih|setor|transfer|gaji|pajak|rekening|kwitansi|kuitansi|uang|token|laporan keuangan|pay|bill|invoice|deposit|tax",
  home: "kunci|gembok|cctv|gerbang|pagar|alarm|apar|pemadam|tamu|parkir|satpam|ronda|keamanan|galon|gas|paket|key|lock|gate|guest|parking|security",
  repair: "perbaiki|betulkan|servis|service|rusak|bocor|mampet|mati|ganti|pasang|lampu|keran|pipa|pompa|toren|wastafel|kloset|ac|cat|tukang|repair|fix|leak|replace|install|broken",
};
const FIND = (Object.entries(WORDS) as [Job, string][]).map(([job, words]) => [job, new RegExp(`(?:^|[^a-z])(?:mem|men|me|di)?(?:${words})(?:nya|kan|i|s|ing)?(?![a-z])`)] as const);

export function guessJob(title: string): Job | null {
  const s = title.toLowerCase();
  let best: Job | null = null, at = Infinity;
  for (const [job, re] of FIND) {
    const m = re.exec(s);
    // At the same place the longer match says more ("ganti sprei").
    if (m && m.index < at) { best = job; at = m.index; }
  }
  // "Ganti" and "beli" say nothing by themselves; what comes after does.
  if (/^\s*(ganti|pasang|replace)\b/.test(s)) return guessJob(s.replace(/^\s*(ganti|pasang|replace)\b/, "")) ?? "repair";
  return best;
}
