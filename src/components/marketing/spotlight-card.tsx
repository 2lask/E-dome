/* ── Ex-carte à halo des pages publiques : NEUTRALISÉE (DESIGN.md §8) ───────
   Rend une carte sobre : surface blanche, bordure fine, rayon 14 px. Plus
   aucune page publique ne l'utilise ; API conservée pour ne rien casser.
   Dans du code neuf, utiliser <Card>. */

export function SpotlightCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "cine" | "theme";
  gold?: boolean;
}) {
  return <div className={`rounded-xl border bg-card text-card-foreground ${className}`}>{children}</div>;
}
