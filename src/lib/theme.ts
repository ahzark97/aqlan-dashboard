// Shared by the theme switch (client) and the root layout (server).
export const THEME_KEY = "theme";
// "light" or "dark": what this browser shows now. The install information
// (lib/manifest.ts) needs it, because the phone paints its own strip under the
// app in the colour written there.
export const SHOWN_COOKIE = "kozin-theme";
// The page's own background (--color-stone-50) in each theme.
export const PAGE = { light: "#faf6ee", dark: "#0d1413" };
// The bar above the page: the clock and the battery.
const TOP = { light: "#0b3e42", dark: PAGE.dark };

declare global { interface Window { kozinBars?: () => void } }

// Runs before the body paints, so the theme applies without a flash.
// The page starts dark (data-theme on <html> in the root layout). A saved
// "light" changes that; a saved "system" takes it off, so globals.css follows
// the phone or computer. kozinBars() runs again at every change.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");var d=document.documentElement.dataset;if(t==="light")d.theme=t;else if(t==="system")delete d.theme}catch(e){}
try{var n=matchMedia("(prefers-color-scheme: dark)");window.kozinBars=function(){var t=document.documentElement.dataset.theme,k=t==="dark"||(!t&&n.matches)?"dark":"light",m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement("meta");m.name="theme-color";document.head.appendChild(m)}m.content=k==="dark"?"${TOP.dark}":"${TOP.light}";document.cookie="${SHOWN_COOKIE}="+k+"; path=/; max-age=31536000; samesite=lax"};kozinBars();n.addEventListener("change",kozinBars)}catch(e){}`;
