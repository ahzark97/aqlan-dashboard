// Shared by the theme switch (client) and the root layout (server).
export const THEME_KEY = "theme";

// Runs before the body paints, so the theme applies without a flash.
// Saved "light" / "dark" wins; saved "system" follows the phone; nothing saved
// = dark (the default look).
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;else if(t!=="system")document.documentElement.dataset.theme="dark"}catch(e){document.documentElement.dataset.theme="dark"}`;
