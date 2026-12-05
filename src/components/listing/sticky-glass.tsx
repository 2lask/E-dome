"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ── Barre collante en verre (DESIGN.md v3 §3) ───────────────────────────────

   Le verre est réservé à ce qui FLOTTE. Cette barre reste donc transparente
   tant qu'elle est à sa place dans la page, et ne prend le verre (`.glass-bar`
   + filet) qu'au moment où elle se détache et glisse au-dessus du contenu.

   `edge="top"` : collée en haut (barre de filtres, étapes) ; `edge="bottom"` :
   collée en bas (barre d'action). La position (`top-*` / `bottom-*`) et les
   marges vivent dans `className`. Un repère invisible, posé juste avant
   (haut) ou juste après (bas), dit si la barre est sortie de sa place. */

export function StickyGlass({
  edge = "top",
  className,
  stuckClassName,
  children,
  ...rest
}: {
  edge?: "top" | "bottom";
  className?: string;
  /** Classes ajoutées quand la barre flotte (en plus du verre). */
  stuckClassName?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "className" | "children">) {
  const bar = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = bar.current;
    const m = mark.current;
    if (!el || !m) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const cs = getComputedStyle(el);
      if (cs.position !== "sticky") { setStuck(false); return; }
      /* Flotte = sortie de sa place ET réellement épinglée au bord (si un
         ancêtre empêche le collage, la barre défile normalement : pas de verre). */
      const r = m.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      if (edge === "top") {
        const top = parseFloat(cs.top) || 0;
        setStuck(r.top < top - 0.5 && Math.abs(b.top - top) < 1);
      } else {
        const edgeY = window.innerHeight - (parseFloat(cs.bottom) || 0);
        setStuck(r.top > edgeY + 0.5 && Math.abs(b.bottom - edgeY) < 1);
      }
    };
    const onChange = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [edge]);

  const marker = <span ref={mark} aria-hidden className="pointer-events-none block h-0 w-full border-0!" />;
  return (
    <>
      {edge === "top" && marker}
      <div
        ref={bar}
        data-stuck={stuck ? "" : undefined}
        className={cn(
          "transition-[background-color,box-shadow,border-color] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
          edge === "top" ? "border-b border-transparent" : "border-t border-transparent",
          stuck && cn("glass-bar border-border", stuckClassName),
          className,
        )}
        {...rest}
      >
        {children}
      </div>
      {edge === "bottom" && marker}
    </>
  );
}
