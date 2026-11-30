/* ── Ex-révélation au défilement : NEUTRALISÉE (DESIGN.md §6 et §8) ─────────
   Le contenu est TOUJOURS visible au repos : ces composants rendent
   simplement l'élément demandé, sans opacité initiale ni translation.
   Les props `delay` et `y` sont acceptées et ignorées pour ne rien casser.
   Dans du code neuf : ne pas les utiliser, écrire l'élément directement. */

export function Reveal({
  children,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "section" | "li" | "header";
}) {
  const Comp = as;
  return <Comp className={className}>{children}</Comp>;
}

/** Ancien conteneur d'apparition échelonnée : un simple conteneur. */
export function RevealGroup({
  children,
  className,
  as = "div",
  label,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "ol" | "ul" | "section";
  label?: string;
}) {
  const Comp = as;
  return (
    <Comp className={className} aria-label={label}>
      {children}
    </Comp>
  );
}

export function RevealItem({
  children,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  const Comp = as;
  return <Comp className={className}>{children}</Comp>;
}
