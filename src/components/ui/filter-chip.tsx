import * as React from "react";
import { cn } from "@/lib/utils";

/* FilterChip (DESIGN.md §5.5) : filtre à bascule (aria-pressed). Inactif :
   blanc bordé ; actif : fond léman doux, texte léman. Compteur optionnel. */

interface FilterChipProps {
  active: boolean;
  onClick: () => void;
  count?: number | string;
  children: React.ReactNode;
  variant?: "solid" | "pill";
  className?: string;
}

export function FilterChip({
  active,
  onClick,
  count,
  children,
  variant = "solid",
  className,
}: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 border px-3 text-[13px] font-medium transition-colors duration-150",
        variant === "pill" ? "rounded-full" : "rounded-md",
        active
          ? "border-leman-border bg-leman-soft text-leman-text"
          : "border-border bg-card text-secondary-text hover:border-border-strong hover:text-foreground",
        className,
      )}
    >
      {children}
      {count !== undefined && (
        /* Couleur pleine, jamais d'opacité : `opacity-70` sur le texte
           secondaire donnait 4,07:1 sur blanc (labo, Explorer). Gris légende
           (5,7:1) au repos ; léman (8,1:1 sur fond doux) quand actif. */
        <span className={cn("tabular-nums font-normal", active ? "text-leman-text" : "text-muted-foreground")}>{count}</span>
      )}
    </button>
  );
}
