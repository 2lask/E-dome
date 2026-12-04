import { cn } from "@/lib/utils";
import { PhotoPlaceholder } from "./photo-placeholder";

/* ── Couverture d'un bien (DESIGN.md v2 §5.14) ───────────────────────────────

   Affiche la vraie photo d'un bien, ou `PhotoPlaceholder` quand il n'en a
   pas (`src` vide, nul ou absent). À utiliser partout où l'on affichait
   `coverOf(p)` ou `p.images[0]` : depuis la v2, `coverOf()` renvoie une
   chaîne VIDE sans photo, jamais une image de banque d'images.

   Le composant est un cadre `relative overflow-hidden` : la `className`
   fixe sa taille ou son ratio (`aspect-[4/3] w-full`, `h-10 w-14`…) et son
   rayon. `imgClassName` s'ajoute à l'`<img>` seulement.

   Accessibilité : `alt` est celui de l'image. Sans photo, le placeholder est
   décoratif quand `alt` est vide (le titre du bien est déjà lu à côté),
   sinon il porte `label` comme libellé. `compact` retire le dessin et la
   légende pour les vignettes de moins de 80 px (un simple fond `--subtle`
   avec une petite façade). */

export function Cover({
  src,
  alt = "",
  label = "Pas encore de photo",
  compact,
  className,
  imgClassName,
}: {
  src?: string | null;
  alt?: string;
  label?: string;
  /** Vignette (moins de 80 px) : façade seule, sans légende. */
  compact?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  const real = typeof src === "string" && src.trim() !== "" ? src : null;
  return (
    <div className={cn("relative overflow-hidden bg-subtle", className)}>
      {real ? (
        // eslint-disable-next-line @next/next/no-img-element -- photos de vendeurs, domaines variés
        <img src={real} alt={alt} loading="lazy" className={cn("absolute inset-0 h-full w-full object-cover", imgClassName)} />
      ) : compact ? (
        <div
          {...(alt ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
          className="absolute inset-0 flex items-center justify-center bg-subtle"
        >
          <svg viewBox="0 0 64 48" aria-hidden className="h-1/2 max-h-6 w-auto text-border-strong" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
            <path d="M10 22 32 6l22 16" vectorEffect="non-scaling-stroke" />
            <path d="M15 19v23h34V19" vectorEffect="non-scaling-stroke" />
            <path d="M28 42V31h8v11" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      ) : (
        <PhotoPlaceholder decorative={!alt} label={label} />
      )}
    </div>
  );
}
