// Shared by the theme switch (client) and the root layout (server).
export const THEME_KEY = "theme";

// Runs before the body paints, so the theme applies without a flash.
// A saved "light" or "dark" wins. Anything else (nothing saved, "system", no
// storage) follows the phone or computer: globals.css does that by itself.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
