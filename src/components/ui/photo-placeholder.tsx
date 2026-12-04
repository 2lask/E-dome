import { cn } from "@/lib/utils";

/* ── Placeholder de photo (DESIGN.md v2 §5.8) ────────────────────────────────

   Ce qui s'affiche quand un bien n'a PAS de photo. Jamais une image de
   banque d'images : elle ferait croire que c'est le bien. À la place, un
   cadre calme au ratio du conteneur : fond `--subtle`, un dessin au trait
   d'une façade (filet `--line-strong`, aucun dégradé), et une légende.

   `label` : la légende (« Photos à venir » par défaut). `caption` : une
   seconde ligne facultative (le type de bien et la localité, par exemple).
   `size="lg"` : version de fiche, dessin et texte plus grands.
   `decorative` : rendu masqué aux technologies d'assistance, SANS libellé
   accessible (carte d'annonce : la localité est déjà lue sous l'image, et
   un `aria-label` en double gênerait `getByLabel`). Le composant
   remplit son parent (`absolute inset-0`) : le parent fixe le ratio. */

export function PhotoPlaceholder({
  label = "Photos à venir",
  caption,
  size = "md",
  decorative = false,
  className,
}: {
  label?: string;
  caption?: string;
  size?: "md" | "lg";
  decorative?: boolean;
  className?: string;
}) {
  const lg = size === "lg";
  return (
    <div
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": caption ? `${label} · ${caption}` : label })}
      className={cn("absolute inset-0 flex flex-col items-center justify-center bg-subtle px-4 text-center", className)}
    >
      <svg
        viewBox="0 0 64 48"
        aria-hidden
        className={cn("text-border-strong", lg ? "h-16 w-[86px]" : "h-10 w-[54px]")}
        fill="none"
        stroke="currentColor"
        strokeWidth={lg ? 1.25 : 1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Façade : toit, murs, porte, deux fenêtres, ligne de sol. */}
        <path d="M10 22 32 6l22 16" vectorEffect="non-scaling-stroke" />
        <path d="M15 19v23h34V19" vectorEffect="non-scaling-stroke" />
        <path d="M28 42V31h8v11" vectorEffect="non-scaling-stroke" />
        <path d="M20 26h5v5h-5zM39 26h5v5h-5z" vectorEffect="non-scaling-stroke" />
        <path d="M4 42h56" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className={cn("mt-3 font-medium text-secondary-text", lg ? "text-[14px]" : "text-[12.5px]")}>{label}</p>
      {caption && <p className={cn("mt-0.5 text-muted-foreground", lg ? "text-[13px]" : "text-[12px]")}>{caption}</p>}
    </div>
  );
}
