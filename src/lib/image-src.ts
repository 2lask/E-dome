/* ── Quelles photos passent par l'optimiseur d'images de Next ? ──────────────
   Celles que `images.remotePatterns` (next.config.ts) accepte : fichiers du
   site, stockage public Supabase, Unsplash. Les autres (aperçu local `blob:`
   ou `data:`, hôte inconnu) sont affichées telles quelles : l'optimiseur les
   refuserait. Fonction pure, partagée par la carte et la galerie. */
export function isOptimizableSrc(src: string): boolean {
  return /^\/(?!\/)/.test(src)
    || /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(src)
    || src.startsWith("https://images.unsplash.com/");
}
