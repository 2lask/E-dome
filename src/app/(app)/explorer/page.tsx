import { Suspense } from "react";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { explorerFacets, searchPublicProperties } from "@/lib/supabase/property-actions";
import { myFavoriteState } from "@/lib/supabase/favorite-actions";
import { alertsReady } from "@/lib/supabase/alert-actions";
import { parseExplorerParams } from "@/lib/explorer-params";
import { ExplorerView } from "@/components/listing/explorer-view";
import { ExplorerSkeleton } from "@/components/listing/explorer-skeleton";

/* Canonique sans paramètre : une recherche filtrée (?q=, ?ville=, ?page=…)
   renvoie à l'Explorer ; les pages de ville portent leur propre canonique. */
export const metadata: Metadata = pageMetadata({
  title: "Biens à vendre et à louer en Suisse romande",
  description: "Appartements, maisons et reprises de bail à Neuchâtel, Lausanne et en Suisse romande, proposés directement par leurs propriétaires, sans frais d'agence.",
  path: "/explorer",
});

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
  const raw = await searchParams;
  const filters = parseExplorerParams(raw);
  /* `alerte=1` : retour de connexion après « Créer une alerte » ou
     « Prévenez-moi » : le formulaire s'ouvre de lui-même. */
  const autoAlert = raw.alerte === "1";
  return (
    <Suspense fallback={<ExplorerSkeleton />}>
      <Catalogue filters={filters} autoAlert={autoAlert} />
    </Suspense>
  );
}

async function Catalogue({ filters, autoAlert }: { filters: ReturnType<typeof parseExplorerParams>; autoAlert: boolean }) {
  const [result, facets, favorites, alertsOk] = await Promise.all([
    searchPublicProperties(filters), explorerFacets(), myFavoriteState(), alertsReady(),
  ]);
  return (
    <ExplorerView
      filters={{ ...filters, page: result.page }}
      result={result}
      facets={facets}
      favorites={favorites}
      alerts={{ ready: alertsOk, signedIn: favorites.signedIn }}
      autoAlert={autoAlert}
    />
  );
}
