import type * as React from "react";
import Link from "next/link";
import { type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* État vide (DESIGN.md §5.9) : une carte calme, centrée. Icône neutre sans
   pastille colorée · titre (15 px, 600) · une phrase qui dit quoi faire ·
   une action (secondaire). Jamais d'illustration décorative ni d'emoji. */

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
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong bg-card px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && <Icon className="h-6 w-6 text-muted-foreground" aria-hidden />}
      <div className="max-w-sm space-y-1">
        <p className="text-[15px] font-semibold text-foreground">{title}</p>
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
