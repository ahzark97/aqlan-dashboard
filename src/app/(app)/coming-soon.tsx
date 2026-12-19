export function ComingSoon({ title, slice, items }: { title: string; slice: string; items: string[] }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-5">
        <p className="text-sm font-medium text-stone-700">Segera hadir · {slice}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-600">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
