import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* En-tête de section des pages publiques (DESIGN.md v2 §2.1, §5.0).
   Sur-titre facultatif (rare : un par page suffit) · titre éditorial
   (`.display-m`, Newsreader 26/32 px) · chapeau en corps public · action à
   droite, alignée sur la ligne de base du titre. */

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
    <div className={cn("flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 id={id} className="display-m">
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-[36rem] text-base leading-relaxed text-secondary-text md:text-[17px]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
