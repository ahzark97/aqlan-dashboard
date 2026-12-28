// The one mark for "comes with Pro", for owners on Free. Beside the name of the
// thing, so it is read as "Laporan Pro".
export function ProTag({ className = "" }: { className?: string }) {
  return <span className={"inline-block shrink-0 rounded-full bg-gold-500 px-1.5 py-0.5 text-[0.625rem] font-bold leading-none text-on-gold " + className}>Pro</span>;
}
