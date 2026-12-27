// Soft light behind the thing to look at. Fades to nothing at its own edges.
export function Glow({ warm }: { warm?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={
        "pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[125%] w-full max-w-7xl -translate-x-1/2 -translate-y-1/2 " +
        (warm
          ? "bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_16%,transparent),transparent)]"
          : "bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-emerald-500)_24%,transparent),transparent)]")
      }
    />
  );
}
