import * as React from "react";
import { cn } from "@/lib/utils";

/* StatusBadge (DESIGN.md §5.4) : statut d'un objet. Fond doux + texte foncé
   du même statut (AA). Le point est un repère plein, statique, sans halo.
   `info` et `neutral` sont neutres : la couleur est réservée aux statuts. */

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_CLASS: Record<StatusTone, string> = {
  success: "chip-success-soft",
  warning: "chip-warning-soft",
  danger: "chip-danger-soft",
  info: "chip-info-soft",
  neutral: "bg-subtle text-secondary-text",
};

interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
  dot?: boolean;
  icon?: React.ReactNode;
}

export const StatusBadge = React.forwardRef<HTMLSpanElement, StatusBadgeProps>(
  ({ tone = "neutral", dot, icon, className, children, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="status-badge"
      className={cn(
        "inline-flex min-h-[22px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium leading-tight",
        TONE_CLASS[tone],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            tone === "success" && "bg-success",
            tone === "warning" && "bg-warning",
            tone === "danger" && "bg-danger",
            tone === "info" && "bg-muted-foreground",
            tone === "neutral" && "bg-muted-foreground",
          )}
        />
      )}
      {icon}
      {children}
    </span>
  ),
);
StatusBadge.displayName = "StatusBadge";
