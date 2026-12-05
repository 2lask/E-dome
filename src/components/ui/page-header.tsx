import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* En-tête de page standard (DESIGN.md §5.0).

   Sur-titre (facultatif) · titre · sous-titre, actions à droite — posé
   directement sur le fond de page. Jamais de bandeau sombre, d'aurore, de
   halo ni de compteurs décoratifs. Les chiffres clés vont DESSOUS, dans une
   rangée de <StatCard>.

   <PageHeader
     eyebrow="Espace membre"
     title="Mes biens"
     description="Vos annonces, leurs vues et leurs demandes."
     actions={<Button>Publier un bien</Button>}
   />

   Rythme : 32 px sous l'en-tête (mb-8) avant le premier bloc. */

export type PageHeaderVariant = "default" | "serif" | "compact" | "display";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Petit sur-titre au-dessus du titre (section, contexte). */
  eyebrow?: ReactNode;
  /** Bouton(s) à droite. Un seul primaire. */
  actions?: ReactNode;
  /** Fil d'Ariane au-dessus du titre. */
  breadcrumb?: ReactNode;
  /** Bouton retour optionnel. */
  back?: ReactNode;
  /** `default` / `serif` (alias historique) : titre de page (Geist).
      `compact` : titre de sous-page ou de panneau.
      `display` : titre de marque (`.display-l`, Geist 600 en v3) des pages publiques. */
  variant?: PageHeaderVariant;
  className?: string;
}

const TITLE_CLS: Record<PageHeaderVariant, string> = {
  default: "text-[26px] leading-[1.15] tracking-[-0.028em] md:text-[30px]",
  serif: "text-[26px] leading-[1.15] tracking-[-0.028em] md:text-[30px]",
  compact: "text-[20px] leading-[1.25] tracking-[-0.02em]",
  display: "",
};

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  breadcrumb,
  back,
  variant = "default",
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("space-y-3", className)}>
      {back}
      {breadcrumb}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
        <div className="min-w-0 max-w-2xl">
          {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
          {variant === "display" ? (
            <h1 className="display-l">{title}</h1>
          ) : (
            <h1 className={cn("font-semibold text-foreground", TITLE_CLS[variant])}>{title}</h1>
          )}
          {description && (
            <p
              className={cn(
                "leading-relaxed",
                variant === "display" ? "mt-4 max-w-[60ch] text-base text-secondary-text md:text-[17px]" : "mt-2 max-w-[65ch] text-[15px] text-muted-foreground",
              )}
            >
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
