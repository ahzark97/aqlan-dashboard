// Shared by the theme switch (client) and the root layout (server).
export const THEME_KEY = "theme";

// Runs in <head> before the body paints, so a saved light/dark choice
// applies without a flash. No saved choice = follow the phone.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
