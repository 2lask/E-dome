/* ── Parcours en étapes (DESIGN.md v2 §3.5, critique « Vendre ») ─────────────
   Liste ordonnée et statique, posée sur la grille : chaque étape est une
   colonne ouverte par un filet, marquée par son SEUL numéro en chiffres de
   titrage (Newsreader, gris de filet) ; ni pastille, ni icône, ni « 01 »
   coloré. Une colonne sur téléphone, deux puis trois dès `md` / `lg`.
   `icon` est accepté pour compatibilité et n'est plus affiché. */

export type TimelineStep = { icon?: React.ReactNode; t: string; d: string };

export function StepsTimeline({ steps, cols = 3 }: { steps: TimelineStep[]; cols?: 2 | 3 }) {
  return (
    <ol className={`grid gap-x-10 gap-y-10 md:gap-y-14 ${cols === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"}`}>
      {steps.map((s, i) => (
        <li key={s.t} className="min-w-0 border-t pt-5">
          <span
            aria-hidden
            className="num block font-[family-name:var(--font-display)] text-[34px] font-medium leading-none tracking-[-0.02em] text-border-strong"
          >
            {i + 1}
          </span>
          <h3 className="mt-5 text-[17px] font-semibold leading-snug tracking-[-0.012em] text-foreground">
            <span className="sr-only">Étape {i + 1} : </span>
            {s.t}
          </h3>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground">{s.d}</p>
        </li>
      ))}
    </ol>
  );
}
