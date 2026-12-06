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
   v2 : état ACTIF perceptible (fond un cran plus sombre à l'appui), icônes à
   16 px, approche légèrement serrée.
   v3 : relief neutre du primaire (`.btn-depth` : filet clair + ombre courte),
   ombre xs du secondaire, enfoncement de 1,5 % à l'appui (`.btn-press`,
   coupé par prefers-reduced-motion). Ajouts : `inverse` et
   `outline-inverse` (sur obsidienne), taille `xl`. */
const buttonVariants = cva(
  "btn-press inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium tracking-[-0.006em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "btn-depth bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        accent: "btn-depth bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        prime: "btn-depth bg-primary text-primary-foreground hover:bg-leman-hover active:bg-[color-mix(in_srgb,var(--leman-hover)_88%,black)]",
        destructive: "btn-depth bg-destructive text-destructive-foreground hover:bg-[color-mix(in_srgb,var(--destructive)_88%,black)] active:bg-[color-mix(in_srgb,var(--destructive)_80%,black)]",
        outline: "btn-outline-depth border border-border-strong bg-card text-foreground hover:border-[color-mix(in_srgb,var(--line-strong)_70%,var(--ink))] hover:bg-paper active:bg-subtle",
        secondary: "bg-subtle text-foreground hover:bg-border active:bg-border-strong",
        ghost: "text-foreground hover:bg-subtle active:bg-border",
        link: "h-auto px-0 text-leman underline-offset-4 hover:underline active:scale-100",
        /* v3 : sur obsidienne (panneau de marque, écran d'accès). Blanc plein,
           texte encre — jamais de verre sur un bouton. */
        inverse: "bg-white text-ink shadow-[0_1px_2px_rgb(0_0_0/0.3)] hover:bg-subtle active:bg-border",
        /* v3 : secondaire sur obsidienne. */
        "outline-inverse": "border border-white/18 bg-white/[0.04] text-white hover:border-white/30 hover:bg-white/[0.08] active:bg-white/[0.12]",
      },
      size: {
        default: "h-10 px-4 max-md:min-h-11",
        sm: "h-9 rounded-md px-3 text-[13px]",
        lg: "h-11 px-5 text-[15px]",
        /* v3 : appel principal d'une page de marque (à combiner avec
           `rounded-full` si l'on veut la pilule). */
        xl: "h-12 px-6 text-[15px]",
        icon: "h-10 w-10 max-md:min-h-11 max-md:min-w-11",
        "icon-sm": "h-9 w-9 rounded-md",
      },
    },
    /* Un lien n'a pas de marge intérieure : la taille (appliquée après la
       variante) la remettait, et le texte se décalait de la colonne. */
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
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
