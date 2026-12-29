// The light of a kos window on the wall: warm, soft all round, with a curtain on
// one side and a plant's shadow. One small still picture, so nothing to blur or
// to work out on a phone. node scripts/window-light.mjs
import sharp from "sharp";
const W = 640, H = 560;
// two by three panes, leaning the way the light falls
const pane = (c, r) => `<rect x="${150 + c * 164}" y="${56 + r * 146}" width="146" height="128" rx="5"/>`;
const folds = [0, 1, 2, 3].map((k) => `<rect x="${432 + k * 17}" y="40" width="9" height="470" fill="#000" fill-opacity="${0.34 - k * 0.03}"/>`).join("");
// a palm in a pot: long narrow leaves from one point
const leaf = (a, l, b) => `<path transform="translate(196 520) rotate(${a})" d="M0 0C${b} ${-l * 0.35} ${b * 1.3} ${-l * 0.7} ${b * 0.4} ${-l}C${-b * 0.3} ${-l * 0.66} ${-b * 0.7} ${-l * 0.3} 0 0Z"/>`;
const palm = [[-66, 220, 30], [-43, 300, 36], [-20, 345, 34], [3, 365, 36], [26, 330, 36], [48, 270, 32], [70, 205, 26]].map((p) => leaf(...p)).join("");
const lean = `transform="translate(120 0) skewX(-13)"`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <filter id="a" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
    <radialGradient id="g" cx=".5" cy=".46" r=".56"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".82"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <mask id="m"><rect width="${W}" height="${H}" fill="url(#g)"/></mask>
  </defs>
  <rect width="${W}" height="${H}" fill="#000"/>
  <g mask="url(#m)"><g ${lean}>
    <g filter="url(#a)" fill="#fff">${[0, 1].flatMap((c) => [0, 1, 2].map((r) => pane(c, r))).join("")}</g>
    <g filter="url(#a)">${folds}</g>
    <g filter="url(#b)" fill="#000" fill-opacity=".62">${palm}</g>
  </g></g></svg>`;
const alpha = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
const flat = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffd595" } }).raw().toBuffer();
const whole = await sharp(flat, { raw: { width: W, height: H, channels: 3 } }).joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
const out = await sharp(whole).resize(300).webp({ quality: 50, alphaQuality: 100, effort: 6 }).toFile("public/landing/window-light.webp");
console.log("window-light.webp", Math.round(out.size / 1024), "KB");
