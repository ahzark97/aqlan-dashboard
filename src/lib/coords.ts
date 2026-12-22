// Reads map coordinates from what an owner is likely to paste: "-6.16, 106.84",
// a Google Maps address-bar link (".../@-6.16,106.84,17z" or "!3d-6.16!4d106.84")
// or a "?q=-6.16,106.84" link. Short share links (maps.app.goo.gl) hold no
// coordinates, so they return null.
export function parseCoords(input: string): { lat: number; lng: number } | null {
  const s = input.trim();
  if (!s) return null;
  const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},\\s*${num}`),
    new RegExp(`[?&](?:q|query|ll)=${num},\\s*${num}`),
    new RegExp(`^${num}\\s*[,; ]\\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat: round(lat), lng: round(lng) };
    }
  }
  return null;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
