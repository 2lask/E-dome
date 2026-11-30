/* ── Ex-carte à halo des pages publiques : NEUTRALISÉE (DESIGN.md §8) ───────
   Plus de halo qui suit le pointeur, plus de dégradé laiton. Les deux tons
   rendent la même carte sobre : surface blanche, bordure fine, rayon 14 px.
   `tone="cine"` garde la classe `.cine-card` pour que la rustine de lisibilité
   (texte blanc → encre, globals.css) s'applique au contenu encore écrit pour
   un fond sombre. API conservée ; dans du code neuf, utiliser <Card>. */

export function SpotlightCard({
  children,
  className = "",
  tone = "theme",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "cine" | "theme";
  gold?: boolean;
}) {
  return (
    <div
      className={`${tone === "cine" ? "cine-card" : ""} relative overflow-hidden rounded-xl border bg-card text-card-foreground ${className}`}
    >
      {children}
    </div>
  );
}
