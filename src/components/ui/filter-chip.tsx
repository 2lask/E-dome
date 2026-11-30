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
        <span className="tabular-nums opacity-70">{count}</span>
      )}
    </button>
  );
}
