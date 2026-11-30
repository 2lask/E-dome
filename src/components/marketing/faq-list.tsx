import { ChevronDown } from "lucide-react";

/* ── Liste de questions repliables ──────────────────────────────────────────
   Des <details> natifs (fonctionnent sans JavaScript, accessibles au
   clavier), regroupés dans une seule carte et séparés par un filet. Le
   chevron tourne en 150 ms ; rien d'autre ne bouge (DESIGN.md §6). */

export type FaqItem = { q: string; a: React.ReactNode };

export function FaqList({ items, openFirst = false }: { items: FaqItem[]; openFirst?: boolean }) {
  return (
    <div className="divide-y rounded-xl border bg-card">
      {items.map((it, i) => (
        <details key={it.q} open={openFirst && i === 0} className="group overflow-hidden first:rounded-t-xl last:rounded-b-xl">
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-medium leading-snug text-foreground transition-colors duration-150 hover:bg-subtle/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6 [&::-webkit-details-marker]:hidden">
            {it.q}
            <ChevronDown
              aria-hidden
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <div className="max-w-2xl px-5 pb-5 text-[15px] leading-relaxed text-secondary-text sm:px-6 md:text-sm">{it.a}</div>
        </details>
      ))}
    </div>
  );
}
