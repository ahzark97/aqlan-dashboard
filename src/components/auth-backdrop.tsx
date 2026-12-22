// Background for the login (and later sign-up) pages: an evening kos street,
// generated with Figma AI ("Login background" in the Figma file). A wide
// picture for computers and a tall one for phones. A tint in the page colour
// sits on top: teal in light mode, near-black in dark mode, so the picture
// follows the theme and the logo and text above it stay readable.
export function AuthBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <picture>
        <source media="(orientation: portrait)" srcSet="/login/kos-street-tall.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element -- a plain background picture */}
        <img src="/login/kos-street-wide.webp" alt="" className="h-full w-full object-cover object-bottom" decoding="async" fetchPriority="high" />
      </picture>
      <div className="absolute inset-0 bg-chrome/35" />
      <div className="absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-chrome/60 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-chrome/50 to-transparent" />
    </div>
  );
}
