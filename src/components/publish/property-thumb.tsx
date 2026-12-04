import { cn } from "@/lib/utils";

/* ── Vignette d'un bien (listes denses : Mes biens, Demandes, Messages) ──────
   La vraie photo du bien, ou un dessin au trait sur fond `--subtle` : jamais
   une image de remplacement qui ferait croire que c'est le bien (DESIGN.md v2
   §5.14). Le parent fixe la taille (`className`, ex. `h-10 w-14`). Toujours
   décorative : le titre du bien est lu à côté. */

export function PropertyThumb({ src, className }: { src?: string | null; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block shrink-0 overflow-hidden rounded-md bg-subtle", className)}>
      {src ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <svg viewBox="0 0 64 48" className="h-[46%] w-auto text-border-strong" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
            <path d="M10 22 32 6l22 16" vectorEffect="non-scaling-stroke" />
            <path d="M15 19v23h34V19" vectorEffect="non-scaling-stroke" />
            <path d="M28 42V31h8v11" vectorEffect="non-scaling-stroke" />
            <path d="M4 42h56" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
      )}
      <span className="pointer-events-none absolute inset-0 rounded-md ring-1 ring-inset ring-ink/[0.06]" />
    </span>
  );
}
