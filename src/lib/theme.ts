// Shared by the theme switch (client) and the root layout (server).
export const THEME_KEY = "theme";

// Runs before the body paints, so the theme applies without a flash.
// The page starts dark (data-theme on <html> in the root layout). A saved
// "light" changes that; a saved "system" takes it off, so globals.css follows
// the phone or computer.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");var d=document.documentElement.dataset;if(t==="light")d.theme=t;else if(t==="system")delete d.theme}catch(e){}`;
