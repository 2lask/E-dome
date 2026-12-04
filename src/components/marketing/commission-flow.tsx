import { ArrowDown, ArrowRight } from "lucide-react";
import { formatNumber } from "@/lib/format";

/* ── Schéma de répartition d'une commission d'apport ────────────────────────
   Prix final → commission → apporteur (net) + part E-Dome. Les montants
   arrivent calculés par l'appelant (apporteurNetChf) : ce composant ne fait
   que les disposer. DESIGN.md v2 : pas de carte dans une carte. Les trois
   temps sont des colonnes séparées par un filet, et le passage de l'une à
   l'autre est marqué par une petite flèche posée SUR le filet. Le laiton ne
   marque que les montants de commission (§1.3). */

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
  const chf = (n: number) => `${formatNumber(Math.round(n))} CHF`;
  const netPct = Math.round((net / gross) * 100);

  return (
    <figure>
      <figcaption className="sr-only">
        Exemple : prix final {chf(price)}, commission de {rateLabel} soit {chf(gross)}, dont {chf(net)} nets pour {apporteur} et {chf(fee)} pour E-Dome.
      </figcaption>

      <div aria-hidden className="grid md:grid-cols-3">
        <Stage label="Prix de vente final" value={chf(price)} />
        <Stage label={`Commission, ${rateLabel}`} value={chf(gross)} commission arrow />
        <div className="relative border-t pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <Joint />
          <Line label={`${apporteur}, net · ${netPct} %`} value={chf(net)} commission />
          <div className="mt-4 border-t pt-4">
            <Line label={`E-Dome · ${100 - netPct} %`} value={chf(fee)} />
          </div>
        </div>
      </div>

      <div aria-hidden className="mt-10">
        <div className="flex h-1.5 overflow-hidden rounded-full bg-subtle">
          <span className="h-full bg-leman" style={{ width: `${netPct}%` }} />
          <span className="h-full flex-1 bg-chart-2" />
        </div>
        <div className="num mt-2.5 flex justify-between gap-4 text-[12.5px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-leman" />{apporteur} · {netPct}&nbsp;%</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-chart-2" />E-Dome · {100 - netPct}&nbsp;%</span>
        </div>
      </div>
    </figure>
  );
}

function Stage({ label, value, commission = false, arrow = false }: { label: string; value: string; commission?: boolean; arrow?: boolean }) {
  return (
    <div className={`relative min-w-0 pb-6 md:pb-0 md:pr-8 ${arrow ? "border-t pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0" : ""}`}>
      {arrow && <Joint />}
      <p className="text-[13px] leading-tight text-muted-foreground">{label}</p>
      <p className={`num mt-3 whitespace-nowrap text-[26px] font-semibold leading-none tracking-[-0.02em] sm:text-[30px] ${commission ? "text-laiton" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

function Line({ label, value, commission = false }: { label: string; value: string; commission?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 md:block">
      <p className="text-[13px] leading-tight text-muted-foreground">{label}</p>
      <p className={`num whitespace-nowrap text-[20px] font-semibold leading-none tracking-[-0.02em] md:mt-2.5 ${commission ? "text-laiton" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

/* La flèche, posée sur le filet qui sépare deux temps. */
function Joint() {
  return (
    <span className="absolute left-1/2 top-0 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-card text-muted-foreground md:left-0 md:top-1/2">
      <ArrowDown className="h-3.5 w-3.5 md:hidden" />
      <ArrowRight className="hidden h-3.5 w-3.5 md:block" />
    </span>
  );
}
