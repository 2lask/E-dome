import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ── Mouvement des pages de marque (DESIGN.md v3 §7) ─────────────────────────

   `Reveal` : apparition au défilement (opacité + quelques pixels).
   `Parallax` : léger décalage d'une couche du héros, grand écran seulement.

   Tout en CSS (`animation-timeline`, classes dans globals.css) : aucun script,
   donc rien d'invisible tant que le JavaScript n'est pas arrivé, et 40 Ko de
   moins sur l'accueil. Un navigateur qui ne connaît pas ces animations, ou un
   visiteur en mouvement réduit, voit simplement le contenu en place. */

export function Reveal({
  children,
  className,
  delay = 0,
  y = 10,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  /** Décalage dans une série (en secondes, comme avant : 0,05 ≈ 10 px). */
  delay?: number;
  y?: number;
  as?: "div" | "li" | "section" | "figure";
}) {
  const style = { "--reveal-y": `${y}px`, "--reveal-from": `${Math.round(delay * 200)}px` } as CSSProperties;
  return <Tag className={cn("reveal", className)} style={style}>{children}</Tag>;
}

/** Une couche du héros, décalée de `depth` px au plus pendant le défilement. */
export function Parallax({ children, className, depth = 16 }: { children: ReactNode; className?: string; depth?: number }) {
  return <div className={cn("parallax", className)} style={{ "--depth": `${-depth}px` } as CSSProperties}>{children}</div>;
}

/** Conteneur de scène : sa sortie de l'écran fait avancer ses couches. */
export function ParallaxScene({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("parallax-scene", className)}>{children}</div>;
}
