/* ── Ex-apparition au défilement : NEUTRALISÉE (DESIGN.md §6 et §8) ─────────
   Le contenu est toujours visible au repos : rend un simple <div>. Les props
   `delay` et `y` sont acceptées et ignorées pour ne rien casser. Dans du code
   neuf, écrire l'élément directement. */

export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return <div className={className}>{children}</div>;
}
