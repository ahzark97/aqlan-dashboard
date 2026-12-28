// Shown the moment a menu link is tapped, while the next page loads, so the
// app never looks frozen. Same shape as the layout's first-load skeleton.
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat / Loading">
      <span aria-hidden="true" className="load-bar" />
      <span aria-hidden="true" className="load-ring left-1/2 top-[45%]" />
      <div className="h-8 w-52 animate-pulse rounded-lg bg-stone-200" />
      <div className="h-36 animate-pulse rounded-2xl bg-stone-200/70" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-24 animate-pulse rounded-2xl bg-stone-200/70" />
        <div className="h-24 animate-pulse rounded-2xl bg-stone-200/70" />
      </div>
    </div>
  );
}
