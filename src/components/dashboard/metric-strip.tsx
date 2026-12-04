import type { ReactNode } from "react";
import { House } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Rangée de chiffres, modèle Stripe Home (DESIGN.md v2 §5.10) ─────────────
   Un chiffre principal, grand, puis les autres en rangée SANS cadre, séparés
   par un filet vertical fin. Posée sur le fond de la page, fermée par un
   filet horizontal. Sur mobile, les chiffres secondaires deviennent des
   lignes (libellé et note à gauche, valeur à droite), lisibles à 390 px.

   Le laiton n'écrit qu'un montant de commission NON NUL : un « 0 CHF » reste
   à l'encre, il n'a rien à signaler (docs/CRITIQUE-DESIGN.md). Chaque valeur
   est réelle ; une donnée absente s'écrit « — ». */

export interface Metric {
  label: string;
  value: string;
  hint?: ReactNode;
  /** Montant de commission : laiton s'il n'est pas nul. */
  commission?: boolean;
}

const isZero = (v: string) => /^[≈\s]*0(\s| |$)/.test(v);

export function MetricStrip({ primary, items, label, className }: { primary: Metric; items: Metric[]; label: string; className?: string }) {
  const gold = (m: Metric) => m.commission && !isZero(m.value);
  return (
    <section aria-label={label} className={cn("border-b pb-6 md:flex md:items-end md:gap-10 md:pb-7", className)}>
      <div className="min-w-0 md:w-[34%] md:shrink-0">
        <p className="text-[13px] font-medium text-muted-foreground">{primary.label}</p>
        <p className={cn(
          "num mt-2 whitespace-nowrap text-[38px] font-semibold leading-none tracking-[-0.03em] md:text-[44px]",
          gold(primary) ? "text-laiton" : "text-foreground",
        )}>
          {/ CHF$/.test(primary.value) ? (
            <>{primary.value.replace(/ CHF$/, "")}<span className="ml-1.5 text-[0.5em] font-medium tracking-normal">CHF</span></>
          ) : primary.value}
        </p>
        {primary.hint && <p className="mt-2.5 text-[13px] leading-snug text-muted-foreground">{primary.hint}</p>}
      </div>
      <dl className={cn("mt-6 divide-y border-t md:mt-0 md:grid md:flex-1 md:divide-y-0 md:border-t-0", items.length === 4 ? "md:grid-cols-4" : items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
        {items.map((m) => (
          <div key={m.label} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3 md:block md:border-l md:py-0 md:pl-6">
            <dt className="col-start-1 row-start-1 truncate text-[13px] text-muted-foreground">{m.label}</dt>
            <dd className={cn(
              "num col-start-2 row-span-2 row-start-1 whitespace-nowrap text-right text-[20px] font-semibold leading-none tracking-[-0.02em] md:mt-2 md:text-left md:text-[24px]",
              gold(m) ? "text-laiton" : "text-foreground",
            )}>
              {m.value}
            </dd>
            {m.hint && <dd className="col-start-1 row-start-2 mt-0.5 truncate text-[12px] leading-snug text-muted-foreground md:mt-2">{m.hint}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

/* Vignette d'un bien dans une ligne de tableau : sa vraie photo, ou une case
   neutre avec une maison au trait. Jamais d'image de remplacement. */
export function PropertyThumb({ src, className }: { src?: string | null; className?: string }) {
  if (!src) {
    return (
      <span aria-hidden className={cn("flex h-10 w-12 shrink-0 items-center justify-center rounded-md bg-subtle text-border-strong", className)}>
        <House className="h-4 w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={cn("h-10 w-12 shrink-0 rounded-md border object-cover", className)} />
  );
}
