import Image from "next/image";
import Link from "next/link";
import { PlayCircle, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { formatNumber } from "@/lib/format";
import { isOptimizableSrc } from "@/lib/image-src";
import { frDay, repriseOf, type MyProperty } from "@/lib/my-property";
import { STATUS_LABEL, chargesLabel, formatFloor, formatLocality, formatRooms, type ListingStatus } from "@/lib/swiss-listing";
import type { TransactionType } from "@/lib/types";

/* ── La carte d'un bien, v2 (DESIGN.md v2 §5.8, référence : Airbnb) ─────────

   Une seule carte pour tout E-Dome. Pas de cadre autour : la PHOTO est
   l'objet (4:3, coins de 14 px), le texte se pose dessous, sur le fond de la
   page. Lecture en quatre lignes : le prix (on le lit en premier), le titre,
   la localité, puis les faits en une ligne à séparateurs fins. Si le vendeur
   a posé une commission, elle tient dans un petit badge laiton à droite du
   prix : le seul doré de la carte. Sur la photo, deux puces claires au plus
   (transaction ou statut, vidéo).

   Sans photo : un placeholder dessiné (`PhotoPlaceholder`), JAMAIS une image
   de banque d'images qui ferait croire que c'est le bien.

   Format suisse (migration 013) : « 3,5 pièces », « 2000 Neuchâtel »,
   l'étage, les charges d'une location et le statut (réservé, vendu, loué),
   quand le vendeur les a renseignés. Composant sans état, utilisable côté
   serveur comme côté client. */

/* Largeur affichée de la carte : 1 colonne sur mobile, 2 dès 640 px, 3 dès
   1024 px (toutes les grilles qui l'accueillent), jamais plus de ~400 px. */
const CARD_SIZES = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw";

/** Le badge d'un bien qui n'est plus disponible (réservé, vendu, loué). */
export function ListingStatusBadge({ status, className }: { status?: ListingStatus; className?: string }) {
  if (!status || status === "disponible") return null;
  return (
    <StatusBadge tone={status === "reserve" ? "warning" : "neutral"} dot className={className}>
      {STATUS_LABEL[status]}
    </StatusBadge>
  );
}

export const TX_LABEL: Record<TransactionType, string> = {
  vente: "À vendre",
  "location-lt": "À louer",
  "location-ct": "Courte durée",
};

export const PRICE_UNIT: Record<TransactionType, string> = {
  vente: "",
  "location-lt": " / mois",
  "location-ct": " / nuit",
};

/** « CHF 1'690'000 » — convention suisse, format déterministe (identique serveur et navigateur). */
export function chfPrice(n: number): string {
  return `CHF ${formatNumber(n)}`;
}

/** `action` : un bouton posé en haut à droite de la photo (le cœur des
    favoris). Il est rendu À CÔTÉ du lien, jamais dedans : un bouton dans un
    lien n'est pas valide et serait mal annoncé par un lecteur d'écran. */
export function ListingCard({ p, priority = false, action }: { p: MyProperty; priority?: boolean; action?: React.ReactNode }) {
  const reprise = repriseOf(p);
  /* La vraie photo du bien, ou rien : aucune image par défaut (CRITIQUE n° 1). */
  const cover = p.images[0] ?? null;
  /* Les pièces d'abord (norme suisse) ; sans elles, chambres et salles d'eau. */
  const facts = [
    p.rooms ? { label: formatRooms(p.rooms) } : null,
    p.area > 0 ? { label: `${formatNumber(p.area)}\u00a0m²` } : null,
    !p.rooms && p.bedrooms > 0 ? { label: `${p.bedrooms}\u00a0ch.`, title: `${p.bedrooms} chambre${p.bedrooms > 1 ? "s" : ""}` } : null,
    !p.rooms && p.bathrooms > 0 ? { label: `${p.bathrooms}\u00a0s.\u00a0d'eau`, title: `${p.bathrooms} salle${p.bathrooms > 1 ? "s" : ""} d'eau` } : null,
    p.floor != null ? { label: formatFloor(p.floor) } : null,
  ].filter(Boolean) as { label: string; title?: string }[];
  const charges = p.transactionType === "location-lt" ? chargesLabel(p.monthlyCharges) : null;
  const available = reprise?.availableFrom ?? p.availableFrom ?? null;
  const prime = p.activePrimeChf
    ? p.commission?.kind === "pourcentage"
      ? `${String(p.commission.ratePct).replace(".", ",")}\u00a0% · ≈\u00a0${formatNumber(Math.round(p.activePrimeChf))}\u00a0CHF`
      : `${formatNumber(p.activePrimeChf)}\u00a0CHF`
    : null;
  const status = p.listingStatus && p.listingStatus !== "disponible" ? p.listingStatus : null;
  const kind = reprise ? "Reprise de bail" : TX_LABEL[p.transactionType];

  return (
    <div className="group/card relative h-full">
      <Link
        href={`/explorer/${p.id}`}
        className="flex h-full flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
      >
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-subtle">
          {cover ? (
            /* Optimisée par next/image (performance, docs/SEO-PERF.md) : la
               photo d'origine (souvent 250 Ko et plus) est servie à la largeur
               de la carte, en WebP/AVIF. Même rendu : remplit la case 4:3. */
            <Image
              src={cover}
              alt=""
              fill
              sizes={CARD_SIZES}
              unoptimized={!isOptimizableSrc(cover)}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : undefined}
              className="h-full w-full object-cover transition-transform duration-200 ease-[cubic-bezier(.2,0,0,1)] group-hover/card:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
            />
          ) : (
            <PhotoPlaceholder decorative label="Pas encore de photo" />
          )}
          {/* Liseré intérieur : la photo garde un bord net sur le fond clair. */}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-ink/[0.06]" />
          <div className={`absolute left-3 top-3 flex flex-wrap items-start gap-1.5 ${action ? "right-14" : "right-3"}`}>
            <span className="photo-chip">{status ? STATUS_LABEL[status] : kind}</span>
            {p.videos.length > 0 && (
              <span className="photo-chip">
                <PlayCircle className="h-3.5 w-3.5" aria-hidden /> Vidéo
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col pt-3.5">
          <div className="flex items-start justify-between gap-3">
            <p className="num whitespace-nowrap text-[17px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
              {chfPrice(p.price)}
              <span className="text-[13px] font-normal tracking-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
            </p>
            {prime ? (
              <Badge variant="prime" className="mt-px shrink-0">
                <span className="sr-only">Commission d&apos;apport : </span>
                <span aria-hidden className="font-normal">Commission</span> {prime}
              </Badge>
            ) : null}
          </div>
          {charges && <p className="num mt-0.5 text-[12.5px] text-muted-foreground">{charges}</p>}
          <p className="mt-1.5 line-clamp-1 text-[15px] leading-snug text-foreground group-hover/card:underline group-hover/card:decoration-border-strong group-hover/card:underline-offset-[3px]">
            {p.title}
          </p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13.5px] text-muted-foreground">
            <span className="truncate">{formatLocality(p.postalCode, p.city)}</span>
            {status ? <span className="sr-only"> · {STATUS_LABEL[status]}</span> : null}
            {p.verifiedAt ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-leman-text">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />Vérifiée<span className="sr-only"> par E-Dome</span>
              </span>
            ) : null}
          </p>
          {(facts.length > 0 || available) && (
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[13px] text-secondary-text">
              {facts.length > 0 && (
                <p className="meta-row num">
                  {facts.map((f) => (
                    <span key={f.label} title={f.title}>
                      {f.label}{f.title ? <span className="sr-only"> ({f.title})</span> : null}
                    </span>
                  ))}
                </p>
              )}
              {available && (
                <p className="text-[12.5px] text-muted-foreground">
                  {reprise ? "Libre" : "Disponible"} dès le <span className="text-foreground">{frDay(available)}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </Link>
      {action ? <div className="absolute right-2.5 top-2.5 z-10">{action}</div> : null}
    </div>
  );
}
