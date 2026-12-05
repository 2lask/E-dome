import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* Chiffre clé (DESIGN.md §5.10).

   Libellé (13 px, gris) · valeur (28 px, 600, chiffres tabulaires) · note
   facultative. Aucune pastille d'icône colorée, aucun halo, aucun compteur
   animé. Une valeur est toujours RÉELLE ou absente ("—").

   `tone="commission"` : la valeur est un montant de commission → texte laiton
   (seul usage autorisé du laiton). `tone="accent"` : valeur en léman, à
   réserver au chiffre principal d'une rangée.

   <StatGrid>
     <StatCard label="Vues (30 j)" value="1'240" />
     <StatCard label="Commission proposée" value="12'500 CHF" tone="commission" />
   </StatGrid>

   `bare` : sans cadre, pour une rangée posée dans une carte existante. */

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  bare = false,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "accent" | "commission";
  bare?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(!bare && "rounded-xl border bg-card p-4 shadow-xs sm:p-5", "min-w-0", className)}>
      <p className="flex items-center gap-1.5 text-[13px] leading-tight text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
        <span className="truncate">{label}</span>
      </p>
      <p
        className={cn(
          "num mt-2.5 truncate text-[24px] font-semibold leading-none tracking-[-0.03em] sm:text-[28px]",
          tone === "commission" ? "text-laiton" : tone === "accent" ? "text-leman" : "text-foreground",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* Rangée de chiffres clés : 2 colonnes sur mobile, 4 (ou `cols`) dès md. */
export function StatGrid({
  children,
  cols = 4,
  className,
}: {
  children: ReactNode;
  cols?: 2 | 3 | 4;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4",
        cols === 3 && "md:grid-cols-3",
        cols === 4 && "md:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
