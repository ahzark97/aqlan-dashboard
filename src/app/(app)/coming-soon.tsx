import { PageHeader } from "@/components/page-header";

export function ComingSoon({ title, slice, items }: { title: string; slice: string; items: string[] }) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} subtitle={`Menu ini sedang dibuat (${slice}). Isinya nanti:`} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item} className="rounded-2xl border border-dashed border-stone-300 p-4 text-sm text-stone-700">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
