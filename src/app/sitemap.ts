import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL, buildSitemap, type SitemapListingRow } from "@/lib/seo";

/* Plan du site : les pages publiques RÉELLES (liste et règles dans
   src/lib/seo.ts, testées par tests/data/seo.test.ts).
   · pages d'entrée et villes de lancement ;
   · chaque bien encore proposé (ni vendu, ni loué ; un bien retiré n'est plus
     en base), avec sa date de dernière modification ;
   · chaque recherche active et chaque agence.
   Lecture avec la clé publique : seulement ce que tout visiteur peut voir.
   Base indisponible ou en erreur : les pages fixes seules, jamais d'échec. */

export const revalidate = 3600;

type Q<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message?: string } | null }>;

async function rows<T>(q: Q<T>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error ? [] : data ?? [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return buildSitemap({ base: SITE_URL, listings: [], searches: [], agencies: [] });

  const db = createClient(url, anon, { auth: { persistSession: false } });
  /* Colonne `listing_status` (migration 013) absente : relecture sans elle,
     le statut est alors lu dans `analytics.suisse`. */
  const listingsQ = async (): Promise<SitemapListingRow[]> => {
    const base = "id, created_at, updated_at, sold_to, analytics";
    const withStatus = await rows<SitemapListingRow>(db.from("properties").select(`${base}, listing_status`).is("sold_to", null).limit(5000));
    if (withStatus.length) return withStatus;
    return rows<SitemapListingRow>(db.from("properties").select(base).is("sold_to", null).limit(5000));
  };
  const [listings, searches, agencies] = await Promise.all([
    listingsQ(),
    rows<{ id: string; created_at: string; active: boolean }>(db.from("searches").select("id, created_at, active").eq("active", true).limit(5000)),
    rows<{ slug: string; created_at: string }>(db.from("agencies").select("slug, created_at").limit(2000)),
  ]);
  return buildSitemap({ base: SITE_URL, listings, searches, agencies });
}
