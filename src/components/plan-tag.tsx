// The marks of the paid plans, the same everywhere (looks: "Plan tags" in
// globals.css). Pro is a brass room-key tag; Juragan is a house sign under
// three golden roofs, for someone with several properties: now and then a light
// runs over it and two sparkles show. Free has no mark.
export function PlanTag({ plan, size = "sm", className = "" }: { plan: "pro" | "juragan"; size?: "sm" | "md" | "lg"; className?: string }) {
  return <span className={`plan-tag plan-tag-${size} plan-tag-${plan} ${className}`}>{plan === "pro" ? "Pro" : <><i aria-hidden="true" />Juragan</>}</span>;
}

// "Comes with Pro", for owners on Free. Beside the name of the thing.
export const ProTag = ({ className }: { className?: string }) => <PlanTag plan="pro" className={className} />;

// A plan's name where it is the heading: the mark, or plain words for Free.
export function PlanName({ id, name, size = "lg" }: { id: string; name: string; size?: "md" | "lg" }) {
  return id === "pro" || id === "juragan" ? <PlanTag plan={id} size={size} /> : <>{name}</>;
}
