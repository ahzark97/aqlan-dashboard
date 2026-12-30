// Installing Kozin on a phone (lib/manifest.ts). The browser says once, early,
// that it can; INSTALL_SCRIPT in the root layout keeps that until it's needed.
type Asking = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { kozinInstall?: Asking } }

export const INSTALL_SCRIPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.kozinInstall=e})`;

export type Way = "iphone" | "android";
export const wayToInstall = (): Way => (/iPhone|iPad|iPod/.test(navigator.userAgent) ? "iphone" : "android");

// Opened from its icon.
const running = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
let done = false;
export const installed = () => done || running();
export function onInstall(changed: () => void) {
  const yes = () => { done = true; changed(); };
  window.addEventListener("appinstalled", yes);
  return () => window.removeEventListener("appinstalled", yes);
}

// True when the phone asked the question itself, whatever the answer was.
export async function promptInstall(): Promise<boolean> {
  const e = window.kozinInstall;
  if (!e) return false;
  window.kozinInstall = undefined; // each one works once
  await e.prompt();
  return true;
}
