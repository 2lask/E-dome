import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";

/* ── Ex-carte lumineuse : NEUTRALISÉE (DESIGN.md §8) ─────────────────────────
   Plus de halo qui suit le pointeur, plus de liseré lumineux : une carte
   sobre (surface blanche, bordure, rayon 14 px, padding 20/24 px). `accent`
   est accepté et ignoré pour ne rien casser. Code neuf : <Card>. */

export function GlowCard({
  className,
  children,
  as: Comp = "div",
  label,
}: {
  accent?: "leman" | "laiton" | "encre";
  className?: string;
  children: React.ReactNode;
  /** Élément rendu (une section titrée reste une <section>). */
  as?: "div" | "section" | "article";
  label?: string;
}) {
  return (
    <Comp aria-label={label} className={cn("relative rounded-xl border bg-card p-5 sm:p-6", className)}>
      {children}
    </Comp>
  );
}

/* En-tête de carte : titre, sous-titre, action à droite. L'icône éventuelle
   est rendue petite et neutre, sans pastille colorée. `gold` est ignoré. */
export function CardHead({ icon: Icon, title, sub, action, className }: {
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  gold?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2", className)}>
      <div className="flex min-w-0 items-start gap-2">
        {Icon && <Icon className="mt-[3px] h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/* ── Ex-chiffre animé : affiche directement la valeur (DESIGN.md §6) ─────── */
export function AnimatedNumber({ value, format = (n) => formatNumber(Math.round(n)) }: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
}) {
  return <span className="tabular-nums">{format(value)}</span>;
}

export function LiveBadge({ on }: { on: boolean }) {
  return (
    <span className={cn("inline-flex min-h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium",
      on ? "bg-leman-soft text-leman-text" : "bg-subtle text-muted-foreground")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", on ? "bg-leman" : "bg-muted-foreground")} aria-hidden />
      {on ? "En direct" : "Hors ligne"}
    </span>
  );
}
