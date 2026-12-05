import { Skeleton } from "@/components/ui/skeleton";

/* Chargement d'une page de l'application (DESIGN.md v3 §8) : la silhouette
   d'une page type — en-tête, rangée de chiffres, contenu — plutôt qu'une
   animation. Seule boucle autorisée : le reflet `.skeleton`. */
export default function Loading() {
  return (
    <div role="status" aria-label="Chargement" className="mx-auto w-full max-w-6xl animate-fade-in">
      <span className="sr-only">Chargement…</span>
      <div className="space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-72 max-w-full rounded-lg" />
        <Skeleton className="h-4 w-[26rem] max-w-full" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4 shadow-xs sm:p-5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-7 w-24 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={i === 2 ? "hidden lg:block" : undefined}>
            <Skeleton className="aspect-[4/3] w-full rounded-xl" />
            <Skeleton className="mt-3.5 h-4 w-1/3" />
            <Skeleton className="mt-2 h-4 w-3/4" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
