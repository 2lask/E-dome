import Link from "next/link";
import { ImageOff, MapPin, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
import { coverOf, frDay, repriseOf, type MyProperty } from "@/lib/my-property";
import type { TransactionType } from "@/lib/types";

/* ── La carte d'un bien (REBUILD.md §3, DESIGN.md §5.1 et §5.8) ─────────────

   Une seule carte pour tout E-Dome. La photo au ratio 4:3, puis le prix
   (c'est ce qu'on lit en premier), le titre, la localité et les faits, tous
   alignés sur la même marge. Si le vendeur a posé une commission, elle
   apparaît dans un petit badge laiton à droite du prix : le seul doré de la
   carte. Composant sans état, utilisable côté serveur comme côté client. */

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

export function ListingCard({ p, priority = false }: { p: MyProperty; priority?: boolean }) {
  const reprise = repriseOf(p);
  const cover = coverOf(p);
  const facts = [
    p.area > 0 ? { label: `${formatNumber(p.area)} m²` } : null,
    p.bedrooms > 0 ? { label: `${p.bedrooms} ch.`, title: `${p.bedrooms} chambre${p.bedrooms > 1 ? "s" : ""}` } : null,
    p.bathrooms > 0 ? { label: `${p.bathrooms} s. d'eau`, title: `${p.bathrooms} salle${p.bathrooms > 1 ? "s" : ""} d'eau` } : null,
  ].filter(Boolean) as { label: string; title?: string }[];
  const prime = p.activePrimeChf
    ? p.commission?.kind === "pourcentage"
      ? `${String(p.commission.ratePct).replace(".", ",")} % · ≈ ${formatNumber(Math.round(p.activePrimeChf))} CHF`
      : `${formatNumber(p.activePrimeChf)} CHF`
    : null;

  return (
    <Link
      href={`/explorer/${p.id}`}
      className="group/card flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-subtle">
        {cover ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={cover}
            alt=""
            loading={priority ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-200 ease-[cubic-bezier(.2,0,0,1)] group-hover/card:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ImageOff className="h-6 w-6 text-muted-foreground" aria-hidden />
          </div>
        )}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="glass-chip">{reprise ? "Reprise de bail" : TX_LABEL[p.transactionType]}</span>
          {p.videos.length > 0 && (
            <span className="glass-chip">
              <PlayCircle className="h-3.5 w-3.5" aria-hidden /> Vidéo
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <p className="text-[18px] font-semibold leading-tight tracking-[-0.01em] tabular-nums text-foreground">
            {chfPrice(p.price)}
            <span className="text-[13px] font-normal tracking-normal text-muted-foreground">{PRICE_UNIT[p.transactionType]}</span>
          </p>
          {prime ? (
            <Badge variant="prime">
              <span className="sr-only">Commission d&apos;apport : </span>
              <span aria-hidden className="font-normal">Commission</span> {prime}
            </Badge>
          ) : null}
        </div>
        <p className="mt-2 truncate text-[15px] font-medium leading-snug text-foreground">{p.title}</p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /> {p.city}
        </p>
        {(facts.length > 0 || reprise?.availableFrom) && (
          <div className="mt-auto pt-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-3 text-[13px] text-secondary-text">
              {facts.map((f, i) => (
                <span key={f.label} className="inline-flex items-center gap-2 tabular-nums" title={f.title}>
                  {i > 0 && <span aria-hidden className="h-1 w-1 rounded-full bg-border-strong" />}
                  {f.label}{f.title ? <span className="sr-only"> ({f.title})</span> : null}
                </span>
              ))}
              {reprise?.availableFrom && (
                <span className="font-medium text-leman-text sm:ml-auto">Libre dès le {frDay(reprise.availableFrom)}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
