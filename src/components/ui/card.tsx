import * as React from "react";

import { cn } from "@/lib/utils";

/* Carte (DESIGN.md §5.1, v3 §4) : surface blanche, bordure `--line`, rayon
   14 px, ombre `xs` (deuxième niveau de surface). Padding 20 px sur mobile,
   24 px dès sm. Jamais de verre, de halo, de dégradé ni de liseré coloré.
   `interactive` (v3) : carte cliquable — élévation douce au survol
   (`.card-lift` : −1 px, ombre `card-hover`, bordure plus nette). */
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = false, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card"
      className={cn(
        "rounded-xl border bg-card text-card-foreground shadow-xs",
        interactive && "card-lift cursor-pointer",
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

/* CardHeader : grid 2-col implicite quand il y a un CardAction.
   Pattern dashboard-2 : titre + description a gauche, action (Badge,
   Button) en haut-droite. */
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-header"
      className={cn(
        "grid auto-rows-min grid-rows-[auto_auto] items-start gap-1 p-5 sm:p-6",
        "has-[[data-slot=card-action]]:grid-cols-[1fr_auto]",
        "[.border-b]:pb-5 sm:[.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  ),
);
CardHeader.displayName = "CardHeader";

/* `as="h2"` quand la carte est directement sous le titre de la page. */
const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement> & { as?: "h2" | "h3" }>(
  ({ className, as: Tag = "h3", ...props }, ref) => (
    <Tag
      ref={ref}
      data-slot="card-title"
      className={cn("text-[15px] leading-snug font-semibold tracking-[-0.01em]", className)}
      {...props}
    />
  ),
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-slot="card-description"
    className={cn("text-[13px] leading-relaxed text-muted-foreground", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

/* CardAction : se positionne en haut-droite via grid-column-2 row-span-2
   dans le CardHeader (cf grid template ci-dessus). */
const CardAction = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className,
      )}
      {...props}
    />
  ),
);
CardAction.displayName = "CardAction";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} data-slot="card-content" className={cn("p-5 pt-0 sm:p-6 sm:pt-0", className)} {...props} />
  ),
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-footer"
      className={cn("flex items-center p-5 pt-0 sm:p-6 sm:pt-0", "[.border-t]:pt-5 sm:[.border-t]:pt-6", className)}
      {...props}
    />
  ),
);
CardFooter.displayName = "CardFooter";

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
