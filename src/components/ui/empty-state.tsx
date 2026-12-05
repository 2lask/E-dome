import type * as React from "react";
import Link from "next/link";
import { type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* État vide (DESIGN.md v2 §5.9, v3) : une carte calme, centrée, bordure
   PLEINE (les pointillés sont réservés aux zones de dépôt). v3 : l'icône
   (20 px, grise) est posée dans une tuile NEUTRE de 40 px — surface blanche,
   liseré, ombre xs, comme une touche (Linear) ; jamais une pastille colorée.
   Titre (15 px, 600) · une phrase qui dit quoi faire · une action
   (secondaire). Jamais d'illustration décorative ni d'emoji. */

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?:
    | { label: string; onClick: () => void; href?: undefined }
    | { label: string; href: string; onClick?: undefined };
  className?: string;
  /** Contenu complémentaire sous l'action (ex. filtres à retirer). */
  children?: React.ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border bg-card px-6 py-12 text-center shadow-xs",
        className,
      )}
    >
      {Icon && (
        <span className="mb-1 flex h-10 w-10 items-center justify-center rounded-lg border bg-paper shadow-xs" aria-hidden>
          <Icon className="h-5 w-5 text-muted-foreground" />
        </span>
      )}
      <div className="max-w-sm space-y-1.5">
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</p>
        {description && (
          <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {action && action.href !== undefined ? (
        <Button variant="outline" size="sm" className="mt-1" asChild>
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : action ? (
        <Button variant="outline" size="sm" className="mt-1" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
      {children}
    </div>
  );
}
