import Link from "next/link";

// Sign in and join, in the header. Join is the gold one on every screen. A
// phone fits both because the logo gives up its words there (page.tsx).
export function HeaderActions({ href, signIn, join, short }: { href: string; signIn: string; join: string; short: string }) {
  const key = "key key-small inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold sm:px-4 ";
  return (
    <>
      <Link href="/login" className={key + "key-plain ml-auto lg:ml-2"}>
        {signIn}
      </Link>
      <a href={href} className={key + "key-gold"}>
        <span className="sm:hidden">{short}</span>
        <span className="hidden sm:inline">{join}</span>
      </a>
    </>
  );
}
