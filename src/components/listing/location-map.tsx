import { MapPin } from "lucide-react";
import { mapEmbedUrl, type GeoPrecision } from "@/lib/geo";

/* ── Situation d'un bien : la carte officielle suisse (action 10) ────────────

   map.geo.admin.ch (swisstopo) intégrée par iframe, route `#/embed` : aucune
   dépendance, aucune clé. Chargement différé (`loading="lazy"`) : la carte ne
   se charge que lorsqu'on arrive à la section.

   Les coordonnées reçues sont déjà arrondies (src/lib/geo.ts) : un cercle
   marque le secteur, jamais une adresse. Composant serveur. */

const PRECISION_NOTE: Record<GeoPrecision, string> = {
  rue: "Le cercle indique le secteur de la rue, pas l'adresse exacte.",
  npa: "Le cercle indique le centre du NPA, pas l'adresse du bien.",
  localite: "Le cercle indique le centre de la commune, pas l'adresse du bien.",
};

export function LocationMap({
  lat, lng, precision, locality,
}: {
  lat: number;
  lng: number;
  precision: GeoPrecision | null;
  /** « 2000 Neuchâtel ». La carte porte déjà son lien « Voir sur
      map.geo.admin.ch » : pas de second lien ici. */
  locality: string;
}) {
  const point = { lat, lng, precision };
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <iframe
        src={mapEmbedUrl(point)}
        title={`Carte de situation, position approximative : ${locality}`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        className="block h-[300px] w-full border-0 bg-subtle md:h-[360px]"
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-3">
        <p className="flex min-w-0 items-center gap-1.5 text-[14px] text-foreground">
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="font-medium">{locality}</span>
          <span className="text-muted-foreground">· Position approximative</span>
        </p>
      </div>
      <p className="border-t bg-subtle px-4 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
        {precision ? PRECISION_NOTE[precision] : "Le cercle indique un secteur, pas l'adresse exacte."} Carte : swisstopo, map.geo.admin.ch.
      </p>
    </div>
  );
}
