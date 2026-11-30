/* ── Parcours en étapes ──────────────────────────────────────────────────────
   Liste ordonnée et statique (DESIGN.md §6 : pas de révélation au défilement).
   Sur téléphone : une colonne, un rail vertical fin relie les numéros. Dès
   `md` : une grille de deux ou trois colonnes, chaque étape coiffée d'un filet.
   Les icônes arrivent déjà rendues depuis le Server Component. */

export type TimelineStep = { icon?: React.ReactNode; t: string; d: string };

export function StepsTimeline({ steps, cols = 3 }: { steps: TimelineStep[]; cols?: 2 | 3 }) {
  return (
    <ol className={`grid gap-0 md:gap-x-8 md:gap-y-10 ${cols === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"}`}>
      {steps.map((s, i) => (
        <li
          key={s.t}
          className="relative grid grid-cols-[32px_1fr] gap-4 pb-8 last:pb-0 md:block md:border-t md:pb-0 md:pt-5"
        >
          {/* Rail mobile entre deux numéros */}
          {i < steps.length - 1 && (
            <span aria-hidden className="absolute bottom-0 left-[15.5px] top-9 w-px bg-border md:hidden" />
          )}
          <span className="relative flex h-8 w-8 items-center justify-center rounded-full border bg-card text-[13px] font-semibold tabular-nums text-foreground md:h-auto md:w-auto md:justify-start md:rounded-none md:border-0 md:bg-transparent md:text-leman">
            <span className="sr-only">Étape </span>
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="pt-1 md:mt-3 md:pt-0">
            <h3 className="flex items-center gap-2 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-foreground">
              {s.icon && <span aria-hidden className="text-muted-foreground [&_svg]:h-4 [&_svg]:w-4">{s.icon}</span>}
              {s.t}
            </h3>
            <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-muted-foreground md:text-sm">{s.d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
