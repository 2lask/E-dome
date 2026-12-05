"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef, useSyncExternalStore } from "react";

/* ── Mouvement des pages de marque (DESIGN.md v3 §7) ─────────────────────────

   `Reveal` : apparition au défilement, UNE fois (opacité + 10 px), courbe
   `--ease-out`, 0,5 s. Rien en boucle. Avec `prefers-reduced-motion`, le
   contenu est rendu tel quel, sans aucun mouvement.

   `Parallax` : décalage vertical très léger (quelques pixels) d'une couche
   pendant le défilement de son conteneur — sert aux aperçus en verre du
   héros. Coupé par `prefers-reduced-motion`. */

const EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({
  children,
  className,
  delay = 0,
  y = 10,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "li" | "section" | "figure";
}) {
  /* Même balisage au serveur et au client (pas d'écart d'hydratation) : en
     mouvement réduit, la transition est simplement instantanée et sans
     translation. */
  const reduce = useReducedMotion();
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={reduce ? { duration: 0 } : { duration: 0.5, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

const WIDE = "(min-width: 1024px)";
function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function isWide() {
  return window.matchMedia(WIDE).matches;
}

/** Une couche du héros, décalée de `depth` px au plus pendant le défilement. */
export function Parallax({
  children,
  className,
  depth = 16,
  progress,
}: {
  children: React.ReactNode;
  className?: string;
  depth?: number;
  progress: MotionValue<number>;
}) {
  const reduce = useReducedMotion();
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);
  const y = useTransform(progress, [0, 1], [0, -depth]);
  /* Parallaxe sur grand écran seulement : sur téléphone, les couches sont
     empilées et ne doivent pas glisser les unes sur les autres. */
  return (
    <motion.div className={className} style={reduce || !wide ? undefined : { y }}>
      {children}
    </motion.div>
  );
}

/** Conteneur de scène : fournit la progression de défilement à ses couches. */
export function ParallaxScene({
  className,
  children,
}: {
  className?: string;
  children: (progress: MotionValue<number>) => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  return (
    <div ref={ref} className={className}>
      {children(scrollYProgress)}
    </div>
  );
}
