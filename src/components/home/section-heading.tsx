import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* En-tête de section des pages publiques (DESIGN.md §2.1, §5.0).
   Sur-titre facultatif · titre (échelle du titre de page, 24/28 px, sous le
   titre d'accroche de 48 px) · chapeau en corps public · action à droite. */

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2
          id={id}
          className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground md:text-[28px]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-3 text-base leading-relaxed text-secondary-text md:text-[17px]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
