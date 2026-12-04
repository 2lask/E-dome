import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { ListingCard } from "@/components/listing/listing-card";
import { FavoriteButton, FavoritesProvider } from "@/components/listing/favorite-button";
import { LoadError, MigrationNotice, SavedTabs } from "@/components/saved/saved-shared";
import { listMyFavorites, type FavoriteItem } from "@/lib/supabase/favorite-actions";
import { countNewForMyAlerts } from "@/lib/supabase/alert-actions";
import { frDay } from "@/lib/my-property";

export const metadata: Metadata = { title: "Favoris" };

/* ── /favoris — les biens enregistrés ────────────────────────────────────────
   Route de membre (proxy). Chaque bien garde sa carte ; un bien qui n'est
   plus disponible le dit : réservé, vendu, loué, ou retiré par son
   propriétaire (le favori survit à la suppression du bien, avec son dernier
   titre connu). Retirer un favori : le cœur, comme partout. */

const GONE_NOTE: Record<"vendu" | "loue", string> = {
  vendu: "Ce bien est vendu. L'annonce reste visible pour mémoire.",
  loue: "Ce bien est loué. L'annonce reste visible pour mémoire.",
};

export default async function FavorisPage() {
  const [list, alertCount] = await Promise.all([listMyFavorites(), countNewForMyAlerts()]);
  const available = list.items.filter((i) => i.status === "disponible" || i.status === "reserve").length;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Favoris"
        description={
          list.ready && list.items.length > 0
            ? `${list.items.length} bien${list.items.length > 1 ? "s" : ""} enregistré${list.items.length > 1 ? "s" : ""}, dont ${available} encore disponible${available > 1 ? "s" : ""}.`
            : "Les biens que vous enregistrez avec le cœur, pour les retrouver et suivre ce qu'ils deviennent."
        }
      />
      <SavedTabs active="favoris" alertCount={alertCount} />

      {!list.ready ? (
        <MigrationNotice what="Les favoris" />
      ) : list.failed ? (
        <LoadError title="Vos favoris n'ont pas pu être chargés" />
      ) : list.items.length === 0 ? (
        <EmptyState
          className="mt-8 py-14"
          icon={Heart}
          title="Aucun favori pour l'instant"
          description="Touchez le cœur d'un bien, dans l'Explorer ou sur sa fiche, pour le retrouver ici."
          action={{ label: "Explorer les biens", href: "/explorer" }}
        />
      ) : (
        <FavoritesProvider state={{ ready: true, signedIn: true, ids: list.items.map((i) => i.propertyId) }}>
          <ul className="mt-8 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-11">
            {list.items.map((item) => (
              <li key={item.propertyId} className="flex flex-col">
                <FavoriteCard item={item} />
              </li>
            ))}
          </ul>
        </FavoritesProvider>
      )}
    </div>
  );
}

function FavoriteCard({ item }: { item: FavoriteItem }) {
  const heart = <FavoriteButton propertyId={item.propertyId} />;

  if (!item.property) {
    /* Bien retiré : même silhouette qu'une carte (cadre 4:3 dessiné, texte
       dessous), sans lien ni image. */
    return (
      <div className="relative flex flex-1 flex-col">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
          <PhotoPlaceholder decorative label="Annonce retirée" />
        </div>
        <div className="absolute right-2.5 top-2.5 z-10">{heart}</div>
        <p className="pt-3.5 text-[13px] font-medium text-muted-foreground">Retirée par le propriétaire</p>
        <p className="mt-1 line-clamp-1 text-[15px] leading-snug text-foreground">{item.title}</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Enregistré le {frDay(item.savedAt)}</p>
      </div>
    );
  }

  const gone = item.status === "vendu" || item.status === "loue";
  /* Un acheteur enregistré (sold_to) sans statut renseigné : le badge suit. */
  const p = item.status === "retire" ? item.property : { ...item.property, listingStatus: item.status };
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className={gone ? "opacity-75" : undefined}>
        <ListingCard p={p} action={heart} />
      </div>
      {gone && <p className="text-[13px] text-muted-foreground">{GONE_NOTE[item.status as "vendu" | "loue"]}</p>}
    </div>
  );
}
