"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X, Expand, LayoutGrid, PlayCircle } from "lucide-react";
import { getImageProps } from "next/image";
import { cn } from "@/lib/utils";
import { isOptimizableSrc } from "@/lib/image-src";

/* ── Galerie d'un bien + visionneuse plein écran ─────────────────────────────

   En tête de fiche (DESIGN.md §5.8), à la manière d'Airbnb :
   · 1 photo  : une seule grande photo, plein cadre ;
   · 2 photos : deux moitiés ;
   · 3-4      : une grande + les autres empilées à droite ;
   · 5 et +   : une grande + quatre vignettes, « Afficher les N photos ».
   Sur téléphone : la première photo seule, avec son compteur.
   Un clic ouvre la visionneuse : flèches, clavier (← → Échap), glissé au
   doigt, vignettes, focus piégé et rendu au bouton d'origine.
   Rendue dans un portail : les seules <img> de la section sont les photos. */

const noopSubscribe = () => () => {};

/* Performance (docs/SEO-PERF.md) : chaque tuile garde la photo d'origine en
   `src` et reçoit un `srcSet` de versions redimensionnées par l'optimiseur de
   Next ; le navigateur charge la plus petite qui couvre la tuile. Même rendu.
   Largeur affichée par tuile : la page fait au plus 1152 px (max-w-6xl). */
function tileSizes(t: number, i: number): string {
  /* Part de la largeur occupée par la tuile en mosaïque (bureau). */
  const share = t === 1 ? 1 : i === 0 ? (t === 3 ? 2 / 3 : 1 / 2) : t === 2 || (t === 4 && i === 3) ? 1 / 2 : t === 3 ? 1 / 3 : 1 / 4;
  return `(min-width: 1152px) ${Math.round(1152 * share)}px, (min-width: 768px) ${Math.round(100 * share)}vw, 100vw`;
}

function responsive(src: string, sizes: string): { srcSet?: string; sizes?: string } {
  if (!isOptimizableSrc(src)) return {};
  const { props } = getImageProps({ src, alt: "", fill: true, sizes });
  return props.srcSet ? { srcSet: props.srcSet, sizes } : {};
}
const photoLabel = (n: number) => `${n} photo${n > 1 ? "s" : ""}`;

export function Gallery({ images, title, hasVideo = false }: { images: string[]; title: string; hasVideo?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const n = images.length;
  const lastTrigger = useRef<HTMLElement | null>(null);

  const show = (i: number, el: HTMLElement) => { lastTrigger.current = el; setOpen(i); };
  const close = useCallback(() => {
    setOpen(null);
    requestAnimationFrame(() => lastTrigger.current?.focus());
  }, []);

  if (n === 0) return null;
  const tiles = images.slice(0, 5);
  const t = tiles.length;

  /* Disposition de la mosaïque (bureau). */
  const gridCls =
    t === 1 ? "md:grid-cols-1"
    : t === 2 ? "md:grid-cols-2"
    : t === 3 ? "md:grid-cols-[2fr_1fr] md:grid-rows-2"
    : t === 4 ? "md:grid-cols-[2fr_1fr_1fr] md:grid-rows-2"
    : "md:grid-cols-4 md:grid-rows-2";
  const tileCls = (i: number) => {
    if (i === 0) return t >= 3 ? (t === 5 ? "md:col-span-2 md:row-span-2" : "md:row-span-2") : "";
    if (t === 4 && i === 3) return "md:col-span-2";
    return "";
  };

  return (
    <>
      <div
        className={cn(
          "relative grid grid-cols-1 gap-2 overflow-hidden rounded-xl",
          "aspect-[4/3] sm:aspect-[16/9] md:aspect-auto md:h-[min(58vh,520px)]",
          gridCls,
        )}
      >
        {tiles.map((src, i) => (
          <button
            key={src + i}
            type="button"
            onClick={(e) => show(i, e.currentTarget)}
            aria-label={`Agrandir la photo ${i + 1} sur ${n}`}
            className={cn(
              "group/tile relative min-h-0 overflow-hidden bg-subtle outline-none",
              "focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-leman",
              i > 0 && "hidden md:block",
              tileCls(i),
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              {...responsive(src, tileSizes(t, i))}
              alt={i === 0 ? title : `${title} — photo ${i + 1}`}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
              className="h-full w-full object-cover transition-opacity duration-150 group-hover/tile:opacity-90"
            />
          </button>
        ))}

        {/* Repères posés sur la photo */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 md:inset-x-4 md:bottom-4">
          <div className="flex flex-wrap gap-2">
            {hasVideo && (
              <a
                href="#video"
                className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-lg border bg-card px-3.5 text-[13px] font-medium text-foreground transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
              >
                <PlayCircle className="h-4 w-4" aria-hidden /> Visite vidéo
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => show(0, e.currentTarget)}
            className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-lg border bg-card px-3.5 text-[13px] font-medium text-foreground transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-11"
          >
            {n > 1 ? <LayoutGrid className="h-4 w-4" aria-hidden /> : <Expand className="h-4 w-4" aria-hidden />}
            {n > 1 ? <>Afficher les {n} photos</> : <>Plein écran<span className="sr-only"> · {photoLabel(n)}</span></>}
          </button>
        </div>
        {n > 1 && (
          <span className="glass-chip pointer-events-none absolute right-3 top-3 tabular-nums md:hidden">
            1 / {n}
          </span>
        )}
      </div>

      <Lightbox images={images} title={title} index={open} setIndex={setOpen} onClose={close} />
    </>
  );
}

function Lightbox({
  images, title, index, setIndex, onClose,
}: {
  images: string[];
  title: string;
  index: number | null;
  setIndex: React.Dispatch<React.SetStateAction<number | null>>;
  onClose: () => void;
}) {
  const n = images.length;
  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [dir, setDir] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);
  /* Vrai côté navigateur seulement : le portail ne se rend pas au serveur. */
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const go = useCallback((d: number) => {
    setDir(d);
    setIndex((i) => (i === null ? i : (i + d + n) % n));
  }, [n, setIndex]);

  const isOpen = index !== null;
  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab" && dialogRef.current) {
        /* Focus piégé dans la visionneuse. */
        const f = dialogRef.current.querySelectorAll<HTMLElement>("button");
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [isOpen, go, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {index !== null && (
        <motion.div
          key="lightbox"
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${title} — photo ${index + 1} sur ${n}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          className="fixed inset-0 z-[80] flex flex-col bg-[var(--obsidian)] text-white"
          onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            const x = e.changedTouches[0]?.clientX;
            if (touchX !== null && x !== undefined && Math.abs(x - touchX) > 50 && n > 1) go(x < touchX ? 1 : -1);
            setTouchX(null);
          }}
        >
          {/* En-tête */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
            <p className="min-w-0 truncate text-[14px] font-medium text-white/85">{title}</p>
            <div className="flex items-center gap-3">
              <span className="glass-dark num inline-flex h-8 items-center rounded-full px-3 text-[13px] text-white/90 shadow-none" aria-live="polite">{index + 1} / {n}</span>
              <button
                ref={closeRef}
                type="button"
                aria-label="Fermer la visionneuse"
                onClick={onClose}
                className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </div>

          {/* Photo */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 md:px-20" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <AnimatePresence initial={false} mode="popLayout" custom={dir}>
              <motion.img
                key={index}
                src={images[index]}
                alt={`${title} — photo ${index + 1} sur ${n}`}
                custom={dir}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -24 }}
                transition={{ duration: reduce ? 0.01 : 0.2, ease: [0.2, 0, 0, 1] }}
                className="max-h-full max-w-full select-none rounded-xl object-contain"
                draggable={false}
              />
            </AnimatePresence>
            {n > 1 && (
              <>
                <button type="button" aria-label="Photo précédente" onClick={() => go(-1)}
                  className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-lg border border-white/20 bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:left-6">
                  <ChevronLeft className="h-6 w-6" aria-hidden />
                </button>
                <button type="button" aria-label="Photo suivante" onClick={() => go(1)}
                  className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-lg border border-white/20 bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:right-6">
                  <ChevronRight className="h-6 w-6" aria-hidden />
                </button>
              </>
            )}
          </div>

          {/* Vignettes */}
          {n > 1 ? (
            <div className="mx-auto max-w-full px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {/* Le ruban de vignettes flotte : verre sombre (v3 §3, galerie plein écran). */}
            <div className="glass-dark no-scrollbar flex max-w-full gap-2 overflow-x-auto rounded-2xl p-2">
              {images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  aria-label={`Afficher la photo ${i + 1}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => { setDir(i > index ? 1 : -1); setIndex(i); }}
                  className={cn(
                    "relative h-12 w-[72px] shrink-0 overflow-hidden rounded-lg transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:h-14 md:w-20",
                    i === index ? "opacity-100 ring-2 ring-white" : "opacity-50 hover:opacity-80",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            </div>
          ) : (
            <p className="py-4 text-center text-[13px] text-white/70">Échap pour fermer</p>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
