import type { ReactNode } from "react";

// A WhatsApp chat as the tenant's phone shows it: a name bar, wallpaper, and
// bubbles with a tail, a time and ticks. Only a picture; nothing is sent.
// Its look is in globals.css under "WhatsApp".

export function WhatsAppLogo({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className + " fill-current"}>
      <path fillRule="evenodd" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.7-.3-1.4-.7-2-1.3-.5-.5-1-1.1-1.3-1.7-.1-.2 0-.4.1-.5l.4-.5.3-.4v-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.3-.9 2.1 0 .9.4 1.8 1 2.6 1.1 1.5 2.4 2.7 4.1 3.4 1.4.6 2.2.7 3 .4.6-.2 1.2-.6 1.5-1.2.1-.3.2-.7.1-1-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

function Ticks() {
  return (
    <svg aria-hidden="true" viewBox="0 0 18 11" className="wa-ticks h-2.5 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 6.2 4.4 9.6 11.2 1.6" />
      <path className="wa-second" d="M8.6 8.6 9.6 9.6 16.6 1.6" />
    </svg>
  );
}

// `foot` is what stands where the time goes on a message that isn't sent yet.
export function WaBubble({ children, time, foot, reply, className = "" }: { children: ReactNode; time?: string; foot?: ReactNode; reply?: boolean; className?: string }) {
  return (
    <div className={"wa-bubble " + (reply ? "wa-in " : "wa-out ") + (foot ? "wa-draft " : "") + className}>
      {children}
      <span className="wa-foot">
        {foot ?? time}
        {!foot && !reply && <Ticks />}
      </span>
    </div>
  );
}

export function WaChat({ name, status, children, className = "" }: { name: string; status: string; children: ReactNode; className?: string }) {
  return (
    <div className={"flex flex-col overflow-hidden rounded-xl ring-1 ring-stone-200 " + className}>
      <div className="flex items-center gap-2.5 bg-wa-bar px-3 py-2 text-cream">
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-500 font-display text-sm font-bold text-on-gold">{name[0]}</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-bold">{name}</span>
          <span className="block text-xs opacity-85">{status}</span>
        </span>
        <WhatsAppLogo className="h-5 w-5 shrink-0" />
      </div>
      <div className="wa-wall flex flex-1 flex-col gap-2 p-3">{children}</div>
    </div>
  );
}
