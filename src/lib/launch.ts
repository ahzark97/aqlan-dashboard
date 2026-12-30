// The loading screen of the installed app (lib/manifest.ts): from the
// tap on its icon until the first page has its content. Never in a browser tab,
// and never again while the app stays open.

// iPhones show nothing while an app starts, unless there is a picture for
// exactly this screen: width, height and dots per pixel. Android makes its own
// from the manifest. Files: public/app/launch-<w>x<h>.png.
export const IPHONES: [number, number, number][] = [
  [440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2], [320, 568, 2],
];
export const launchPicture = ([w, h, d]: [number, number, number]) => ({
  href: `/app/launch-${w * d}x${h * d}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)`,
});

// Runs before anything is painted. It goes once <main> holds a page instead of
// the grey placeholder (aria-busy), after at least half a second so it doesn't
// flash by, and after 8 seconds whatever happens.
export const LAUNCH_SCRIPT = `(function(){try{var h=document.documentElement;if(!(matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)||sessionStorage.getItem("kozin-open"))return;sessionStorage.setItem("kozin-open","1");h.dataset.launch="on";if(navigator.standalone===true)h.dataset.iphone="";var s=Date.now(),i=setInterval(function(){var a=Date.now()-s,m=document.querySelector("main");if(a<8000&&(a<500||!m||!m.textContent.trim()||m.querySelector('[aria-busy="true"]')))return;clearInterval(i);h.dataset.launch="out";setTimeout(function(){delete h.dataset.launch},560)},80)}catch(e){delete document.documentElement.dataset.launch}})()`;
