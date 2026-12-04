import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/* Boutons (DESIGN.md §5.2) — une seule couleur d'accent, le Léman.
   · `default` (= `accent`, `prime`) : PRIMAIRE léman, une action principale par zone.
   · `outline` : SECONDAIRE, fond blanc, bordure.
   · `secondary` / `ghost` : DISCRETS (barres d'outils, actions de ligne).
   · `destructive` : DANGER, uniquement pour une action irréversible.
   · `link` : lien léman souligné au survol.
   `accent` et `prime` sont conservés comme alias du primaire : le laiton n'est
   plus une couleur de bouton. 40 px de haut, 44 px minimum sur mobile.
   v2 : état ACTIF perceptible (fond un cran plus sombre à l'appui, sans
   déplacement), icônes à 16 px, approche légèrement serrée. */
const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium tracking-[-0.005em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        accent: "bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        prime: "bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive",
        outline: "border border-border-strong bg-card text-foreground hover:border-[color-mix(in_srgb,var(--line-strong)_70%,var(--ink))] hover:bg-paper active:bg-subtle",
        secondary: "bg-subtle text-foreground hover:bg-border active:bg-border-strong",
        ghost: "text-foreground hover:bg-subtle active:bg-border",
        link: "h-auto px-0 text-leman underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 max-md:min-h-11",
        sm: "h-9 rounded-md px-3 text-[13px]",
        lg: "h-11 px-5 text-[15px]",
        icon: "h-10 w-10 max-md:min-h-11 max-md:min-w-11",
        "icon-sm": "h-9 w-9 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
