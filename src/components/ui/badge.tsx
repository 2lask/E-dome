import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/* Badge (DESIGN.md §5.4) : 22 px de haut, 12 px, rayon 6 px (forme
   « square » par défaut ; « pill » pour un compteur). Couleurs = statuts.
   `prime` : le seul usage du laiton — le montant d'une commission. */

const badgeVariants = cva(
  "inline-flex min-h-[22px] items-center gap-1 whitespace-nowrap border px-2 py-0.5 text-[12px] font-medium leading-tight tabular-nums",
  {
    variants: {
      variant: {
        default: "border-transparent bg-subtle text-foreground",
        secondary: "border-transparent bg-subtle text-secondary-text",
        destructive: "border-transparent chip-danger-soft",
        outline: "border-border bg-card text-secondary-text",
        success: "border-transparent chip-success-soft",
        warning: "border-transparent chip-warning-soft",
        danger: "border-transparent chip-danger-soft",
        info: "border-transparent bg-subtle text-secondary-text",
        /* Montant de commission : seule apparition du laiton. */
        prime: "chip-prime",
        /* Accent / sélection. */
        leman: "border-transparent bg-leman-soft text-leman-text",
      },
      shape: {
        pill: "rounded-full",
        square: "rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      shape: "square",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, shape, ...props }: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, shape }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
