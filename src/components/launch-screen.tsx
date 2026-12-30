// The installed app's loading screen (lib/launch.ts; its styles are at the end
// of globals.css). The logo's K is a small kos: its windows light up one after
// another, and when the page is there its gold door opens and you go in.
// Starts as the plain logo in the middle, just like the phone's own start screen.
const WINDOWS = [[25.5, 26], [35.5, 26], [25.5, 35], [35.5, 35], [25.5, 44], [35.5, 44]];
const ORDER = [3, 0, 5, 1, 4, 2]; // somebody is home here first, then there

export function LaunchScreen() {
  return (
    <div id="launch" aria-hidden="true">
      <svg viewBox="-30 -30 160 160" focusable="false">
        <g className="moon"><circle cx="92" cy="-4" r="13" fill="#e8b765" /><circle className="bite" cx="98" cy="-8" r="11" /></g>
        <rect width="100" height="100" rx="24" fill="#0e4b50" />
        <rect x="20" y="20" width="27" height="60" rx="6" fill="#f6f0e5" />
        <path d="M74 26 L54 50 L74 74" fill="none" stroke="#f6f0e5" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        {WINDOWS.map(([x, y], i) => (
          <g key={i}>
            <rect className="pane" x={x} y={y} width="6" height="6" rx="1.4" fill="#cfd8d0" />
            <rect className="lamp" x={x} y={y} width="6" height="6" rx="1.4" fill="#f0a92e" style={{ animationDelay: `${0.12 + ORDER[i] * 0.16}s` }} />
          </g>
        ))}
        <path d="M27 80 V62 a6.5 6.5 0 0 1 13 0 V80 Z" fill="#ffe3a3" />
        <path className="door" d="M27 80 V62 a6.5 6.5 0 0 1 13 0 V80 Z" fill="#c8923a" />
      </svg>
      <i />
    </div>
  );
}
