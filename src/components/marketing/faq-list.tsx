import { ChevronDown } from "lucide-react";

/* ── Liste de questions repliables ──────────────────────────────────────────
   Des <details> natifs (fonctionnent sans JavaScript, accessibles au
   clavier), posés sur la grille entre deux filets, séparés par un filet
   (DESIGN.md v2 §3.5 : pas de cadre autour d'un texte à lire). Le chevron
   tourne en 150 ms ; rien d'autre ne bouge (§6). */

export type FaqItem = { q: string; a: React.ReactNode };

export function FaqList({ items, openFirst = false }: { items: FaqItem[]; openFirst?: boolean }) {
  return (
    <div className="divide-y border-y">
      {items.map((it, i) => (
        <details key={it.q} open={openFirst && i === 0} className="group">
          <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-6 rounded-md py-4 text-[16px] font-medium leading-snug text-foreground transition-colors duration-150 hover:text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {it.q}
            <ChevronDown
              aria-hidden
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <div className="max-w-[40rem] pb-6 pr-10 text-[15px] leading-relaxed text-secondary-text">{it.a}</div>
        </details>
      ))}
    </div>
  );
}
