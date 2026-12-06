import "server-only";

/* ── Lire TOUTES les lignes ──────────────────────────────────────────────────
   L'API de Supabase plafonne chaque réponse (1'000 lignes par défaut), quel
   que soit le `.limit()` demandé, et sans erreur : un calcul d'argent ou un
   tableau de bord serait faux en silence au-delà. On lit donc par pages.
   `page(from, to)` doit poser un ordre STABLE (clé unique) et `.range()`. */

const PAGE = 1000;

export async function fetchAll<T, E extends { code?: string }>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: E | null }>,
  max = 100_000,
): Promise<{ data: T[]; error: E | null }> {
  const out: T[] = [];
  while (out.length < max) {
    const { data, error } = await page(out.length, out.length + PAGE - 1);
    if (error) return { data: out, error };
    if (!data || data.length === 0) break;
    out.push(...data);
    /* Moins de 100 lignes : la fin. Entre 100 et 999, ce peut être un plafond
       serveur plus bas : on relit la suite, qui revient vide si c'est fini. */
    if (data.length < 100) break;
  }
  return { data: out, error: null };
}
