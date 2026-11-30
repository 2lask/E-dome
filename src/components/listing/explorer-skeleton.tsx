import { Skeleton } from "@/components/ui/skeleton";

/* ── Squelette de l'Explorer ─────────────────────────────────────────────────
   Affiché pendant la lecture des biens (Suspense dans /explorer). Il reprend
   la silhouette exacte de la page : en-tête, recherche, filtres, cartes.
   `.skeleton` est la seule boucle autorisée (DESIGN.md §6) ; elle s'arrête
   si l'utilisateur réduit les animations. */

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-28 rounded-md" />
          <Skeleton className="h-[22px] w-24 rounded-md" />
        </div>
        <Skeleton className="mt-3 h-4 w-3/4 rounded-md" />
        <Skeleton className="mt-2 h-3.5 w-1/3 rounded-md" />
        <div className="mt-4 flex gap-3 border-t pt-3">
          <Skeleton className="h-3.5 w-12 rounded-md" />
          <Skeleton className="h-3.5 w-10 rounded-md" />
          <Skeleton className="h-3.5 w-14 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function ExplorerSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement des biens…</span>
      <div className="mb-6 space-y-3">
        <Skeleton className="h-7 w-56 rounded-md md:h-8" />
        <Skeleton className="h-4 w-full max-w-md rounded-md" />
      </div>
      <Skeleton className="h-11 w-full rounded-lg" />
      <div className="mt-3 hidden flex-wrap gap-2 md:flex">
        {["w-56", "w-44", "w-40", "w-40", "w-36"].map((w, i) => (
          <Skeleton key={i} className={`h-10 rounded-lg ${w}`} />
        ))}
      </div>
      <div className="mt-6 border-t pt-5">
        <Skeleton className="h-3.5 w-20 rounded-md" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <ListingCardSkeleton key={i} />)}
        </div>
      </div>
    </div>
  );
}
