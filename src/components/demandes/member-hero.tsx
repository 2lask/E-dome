import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── En-tête de l'espace membre (Mes biens, Demandes, Règlements) ───────────
   Ancien bandeau cinématique, ramené au système (DESIGN.md §5.0) : un
   <PageHeader> posé sur le fond de page — sur-titre, titre, sous-titre,
   actions à droite — puis une rangée de chiffres clés RÉELS passés par la
   page (jamais un chiffre décoratif). Pas d'aurore, de halo ni de fond sombre.
   API conservée ; `icon` est accepté et n'est plus affiché. */

export interface HeroStat {
  label: string;
  value: string;
  /** Montant de commission : rendu en laiton (texte seulement). */
  prime?: boolean;
  hint?: string;
}

export function MemberHero({
  eyebrow,
  title,
  description,
  actions,
  stats,
  className,
}: {
  eyebrow: string;
  icon: LucideIcon;
  title: React.ReactNode;
  description: React.ReactNode;
  actions?: React.ReactNode;
  stats?: HeroStat[];
  className?: string;
}) {
  return (
    <header className={cn("", className)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
        <div className="min-w-0 max-w-2xl">
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground md:text-[28px]">{title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{description}</p>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {stats && stats.length > 0 && (
        <dl
          className={cn(
            "mt-6 grid gap-3 sm:gap-4",
            stats.length === 3 ? "grid-cols-3" : "grid-cols-2 md:grid-cols-4",
          )}
        >
          {stats.map((s) => (
            <div key={s.label} className="min-w-0 rounded-xl border bg-card p-3 sm:p-5">
              <dt className="truncate text-[12px] leading-tight text-muted-foreground sm:text-[13px]">{s.label}</dt>
              <dd
                className={cn(
                  "mt-2 truncate text-[18px] font-semibold leading-none tracking-[-0.02em] tabular-nums sm:text-[28px]",
                  s.prime ? "text-laiton" : "text-foreground",
                )}
              >
                {s.value}
              </dd>
              {s.hint && <dd className="mt-2 truncate text-[12px] text-muted-foreground">{s.hint}</dd>}
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

/* Classes de bouton pour les actions de l'en-tête (44 px de haut) :
   `heroBtnLight` = PRIMAIRE léman, `heroBtnGlass` = SECONDAIRE. Noms
   historiques conservés. */
export const heroBtnLight =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-[14px] font-medium text-primary-foreground transition-colors duration-150 hover:bg-leman-hover md:h-10";
export const heroBtnGlass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border-strong bg-card px-4 text-[14px] font-medium text-foreground transition-colors duration-150 hover:bg-subtle md:h-10";
