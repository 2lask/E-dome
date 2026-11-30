import { ArrowDown, ArrowRight } from "lucide-react";
import { formatNumber } from "@/lib/format";

/* ── Schéma de répartition d'une commission d'apport ────────────────────────
   Prix final → commission → apporteur (net) + part E-Dome. Les montants
   arrivent calculés par l'appelant (apporteurNetChf) : ce composant ne fait
   que les disposer. Schéma statique : cases à bordure fine, flèches grises,
   une barre de proportion. Le laiton ne marque que les montants de
   commission (DESIGN.md §1.3). */

export function CommissionFlow({
  price,
  rateLabel,
  gross,
  net,
  fee,
  apporteur,
}: {
  price: number;
  rateLabel: string;
  gross: number;
  net: number;
  fee: number;
  apporteur: string;
}) {
  const chf = (n: number) => `${formatNumber(Math.round(n))} CHF`;
  const netPct = Math.round((net / gross) * 100);

  return (
    <figure>
      <figcaption className="sr-only">
        Exemple : prix final {chf(price)}, commission de {rateLabel} soit {chf(gross)}, dont {chf(net)} nets pour {apporteur} et {chf(fee)} pour E-Dome.
      </figcaption>

      <div aria-hidden className="grid items-center gap-2 md:grid-cols-[1fr_40px_1fr_40px_1fr] md:gap-0">
        <Node label="Prix de vente final" value={chf(price)} />
        <Arrow />
        <Node label={`Commission (${rateLabel})`} value={chf(gross)} commission />
        <Arrow />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-1 md:gap-3">
          <Node label={`${apporteur}, net (${netPct} %)`} value={chf(net)} commission small />
          <Node label={`E-Dome (${100 - netPct} %)`} value={chf(fee)} small muted />
        </div>
      </div>

      <div aria-hidden className="mt-8">
        <div className="flex h-2 overflow-hidden rounded-full bg-subtle">
          <span className="h-full bg-leman" style={{ width: `${netPct}%` }} />
          <span className="h-full flex-1 bg-chart-2" />
        </div>
        <div className="mt-2 flex justify-between text-[12px] tabular-nums text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-leman" />{apporteur} · {netPct} %</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-chart-2" />E-Dome · {100 - netPct} %</span>
        </div>
      </div>
    </figure>
  );
}

function Node({ label, value, commission = false, small = false, muted = false }: { label: string; value: string; commission?: boolean; small?: boolean; muted?: boolean }) {
  return (
    <div className={`min-w-0 rounded-lg border p-4 ${muted ? "bg-subtle/60" : "bg-card"}`}>
      <p className="truncate text-[12px] leading-tight text-muted-foreground sm:text-[13px]">{label}</p>
      <p
        className={`mt-1.5 whitespace-nowrap font-semibold leading-none tracking-[-0.02em] tabular-nums ${small ? "text-[17px] sm:text-[20px]" : "text-[20px] sm:text-[24px]"} ${commission ? "text-laiton" : "text-foreground"}`}
      >
        {value}
      </p>
    </div>
  );
}

function Arrow() {
  return (
    <span className="flex items-center justify-center text-muted-foreground">
      <ArrowDown className="h-4 w-4 md:hidden" />
      <ArrowRight className="hidden h-4 w-4 md:block" />
    </span>
  );
}
