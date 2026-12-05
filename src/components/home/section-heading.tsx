import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* En-tête de section des pages de marque (DESIGN.md v3 §2).
   Sur-titre facultatif (un repère court, discret) · titre `.display-m`
   (Geist 600, très serré) · chapeau · action alignée sur la ligne de base.
   `tone="dark"` : posé sur une section obsidienne (titre argenté, chapeau
   `--silver`, sur-titre `--leman-bright`). */

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
  className,
  tone = "light",
  align = "start",
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  tone?: "light" | "dark";
  align?: "start" | "center";
}) {
  const dark = tone === "dark";
  const center = align === "center";
  return (
    <div
      className={cn(
        "flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10",
        center && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("min-w-0 max-w-2xl", center && "mx-auto")}>
        {eyebrow && (
          <p className={cn("mb-4 text-[13px] font-medium tracking-[-0.005em]", dark ? "text-[var(--leman-bright)]" : "text-leman")}>
            {eyebrow}
          </p>
        )}
        <h2 id={id} className={cn("display-m", dark && "text-silver-gradient")}>
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              "mt-4 max-w-[36rem] text-base leading-relaxed md:text-[17px]",
              center && "mx-auto",
              dark ? "text-[var(--silver)]" : "text-secondary-text",
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
