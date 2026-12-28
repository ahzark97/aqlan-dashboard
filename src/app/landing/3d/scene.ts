import type { Model, Poses, Scene } from "./gl";
import type { Look } from "./view";

// Keeps one 3D model on the page alive: loads it once it is in sight and the
// browser has time, draws only while it can be seen, fades between day and
// night with the theme, and stands still when motion is off. Until then, and
// whenever 3D is not possible or data saving is on, the still picture under
// the canvas stays.
export type Moment = { dt: number; clock: number; still: boolean };
export type Frame = {
  look: Look;
  poses: Poses;
  moving?: boolean; // not at rest yet: keep drawing, also when motion is off
  busy?: boolean; // full speed, please; otherwise half speed will do
};
type Parts = {
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  name: string;
  model: Model;
  frame: (m: Moment) => Frame;
  live: (on: boolean) => void;
  sharp?: number; // at least this many dots per pixel, for small models
};

export function runScene({ box, canvas, name, model, frame, live, sharp: least = 1 }: Parts) {
  const root = document.documentElement;
  const night = matchMedia("(prefers-color-scheme: dark)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : night.matches);
  const isStill = () => calm.matches || root.hasAttribute("data-still");

  let scene: Scene | undefined, now: Frame | undefined, asked = false, gone = false, seen = false, raf = 0, last = 0, clock = 0;
  let dark = +isDark(), wantDark = dark;
  const touch = matchMedia("(pointer: coarse)");
  let scrolled = -1000;
  const onScroll = () => { scrolled = performance.now(); };

  const paint = () => {
    now ??= frame({ dt: 0, clock, still: isStill() });
    scene?.draw(now.look, dark, clock, now.poses);
  };
  const tick = (time: number) => {
    raf = 0;
    if (!scene || !seen || document.hidden) return;
    // A finger scrolling the page comes first: the picture waits for it.
    if (touch.matches && time - scrolled < 160 && !now?.busy) return wake();
    const still = isStill(), fading = Math.abs(dark - wantDark) > 0.005;
    if (!now?.busy && !fading && time - last < 30) return wake();
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (!still) clock += dt;
    dark = still || !fading ? wantDark : dark + (wantDark - dark) * (1 - Math.exp(-dt * 4));
    now = frame({ dt, clock, still });
    paint();
    if (!still || now.moving) wake();
  };
  const wake = () => {
    if (!raf && scene && seen) raf = requestAnimationFrame(tick);
  };

  const fit = () => {
    const r = canvas.getBoundingClientRect(), sharp = Math.max(least, Math.min(devicePixelRatio || 1, 2));
    const w = Math.round(r.width * sharp), h = Math.round(r.height * sharp);
    if (!scene || !w || (canvas.width === w && canvas.height === h)) return;
    scene.resize(w, h); // empties the canvas, so paint before it is shown
    paint();
  };
  const theme = () => {
    const want = isDark();
    scene?.light(want).then(() => {
      wantDark = +want;
      wake();
    }, () => {});
  };
  const start = async () => {
    if (gone || asked) return;
    asked = true;
    try {
      const { openScene } = await import("./gl");
      const made = await openScene(canvas, name, model, isDark());
      if (gone) return;
      scene = made;
      dark = wantDark = +isDark();
      fit();
      paint();
      wake();
      live(true);
    } catch (e) {
      console.warn("3D view off, still picture stays:", e);
    }
  };
  const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(() => start(), { timeout: 3000 }) : setTimeout(start, 600));
  const lost = (e: Event) => {
    e.preventDefault();
    scene = undefined;
    live(false);
  };

  // On a weak phone the still picture stays until it is touched. (Not judged by
  // the browser's guess of the line: it calls good laptops "3g".)
  const { connection, deviceMemory = 8 } = navigator as { connection?: { saveData?: boolean }; deviceMemory?: number };
  const saving = connection?.saveData;
  const light = deviceMemory <= 4;
  const view = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !asked && !saving && !light) {
      if (document.readyState === "complete") soon();
      else addEventListener("load", soon, { once: true });
    }
    last = 0;
    wake();
  });
  const size = new ResizeObserver(fit);
  const attributes = new MutationObserver(() => {
    theme();
    wake();
  });
  if (light && !saving) box.addEventListener("pointerdown", start, { once: true });
  addEventListener("scroll", onScroll, { passive: true });
  view.observe(box);
  size.observe(canvas);
  attributes.observe(root, { attributeFilter: ["data-theme", "data-still"] });
  night.addEventListener("change", theme);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);
  return {
    wake,
    isStill,
    isLive: () => !!scene,
    stop() {
      gone = true;
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      view.disconnect();
      box.removeEventListener("pointerdown", start);
      size.disconnect();
      attributes.disconnect();
      removeEventListener("load", soon);
      night.removeEventListener("change", theme);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
    },
  };
}
