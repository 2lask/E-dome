import { Suspense } from "react";
import type { Metadata } from "next";
import { explorerFacets, searchPublicProperties } from "@/lib/supabase/property-actions";
import { parseExplorerParams } from "@/lib/explorer-params";
import { ExplorerView } from "@/components/listing/explorer-view";
import { ExplorerSkeleton } from "@/components/listing/explorer-skeleton";

export const metadata: Metadata = {
  title: "Explorer les biens",
  description: "Biens à vendre et à louer en Suisse romande, proposés directement par leurs propriétaires.",
};

/* ── /explorer (REBUILD.md §3, PLAN-PRODUIT.md action 4) ─────────────────────
   Composant serveur. Les filtres vivent dans l'adresse (`parseExplorerParams`,
   schéma dans src/lib/explorer-params.ts) : Postgres filtre, trie et pagine
   (24 par page, compte exact), et le client ne fait que réécrire l'URL.
   `?q=` reste compatible (menu ⌘K, ancienne page /recherche), comme
   `?prime=1`. Le squelette s'affiche au premier chargement ; ensuite, la
   page reste en place et s'atténue pendant la mise à jour. */
export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseExplorerParams(await searchParams);
  return (
    <Suspense fallback={<ExplorerSkeleton />}>
      <Catalogue filters={filters} />
    </Suspense>
  );
}

async function Catalogue({ filters }: { filters: ReturnType<typeof parseExplorerParams> }) {
  const [result, facets] = await Promise.all([searchPublicProperties(filters), explorerFacets()]);
  return <ExplorerView filters={{ ...filters, page: result.page }} result={result} facets={facets} />;
}
