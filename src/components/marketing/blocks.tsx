import { SectionHeading as BrandHeading } from "@/components/home/section-heading";
import { cn } from "@/lib/utils";
import { BrandFooter } from "./brand-footer";

/* ── Briques des pages de marque (DESIGN.md v3 « Graphite & verre ») ─────────

   Une page de marque est un RÉCIT en bandes pleine largeur qui alternent :
   clair (`.surface-atmosphere`, lumière très douce sur papier) et obsidienne
   (`.surface-obsidian`, halos froids diffus + trame fine). Le texte reste dans
   une colonne de 1152 px (`Container`). L'appel final et le pied de page de
   marque forment un seul bloc obsidienne.

   `BrandPage` annule la marge intérieure de la coquille (`<main>` : 16/32 px
   sur les côtés, 24/32 px en haut, 80 px + zone sûre en bas sur téléphone
   pour la barre d'onglets) : les bandes vont de bord à bord du contenu, sans
   débordement horizontal. Le pied de page rend l'espace de la barre
   d'onglets sur téléphone. */

export function BrandPage({
  children,
  flushTop = true,
  footer = true,
  className,
}: {
  children: React.ReactNode;
  /** `false` si un bandeau est posé au-dessus de la page (hors de cette brique). */
  flushTop?: boolean;
  footer?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "-mx-4 md:-mx-8",
        flushTop && "-mt-6 md:-mt-8",
        footer && "-mb-[calc(80px+env(safe-area-inset-bottom))] md:-mb-8",
        className,
      )}
    >
      {children}
      {footer && <BrandFooter />}
    </div>
  );
}

/** La colonne de lecture d'une bande : 1152 px, marges de 20/32/40 px. */
export function Container({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 md:px-8 lg:px-10", className)}>{children}</div>;
}

/* En-tête d'une page de marque : sur-titre, titre `.display-l`, chapeau, au
   plus deux boutons (children). `aside` : un complément à droite (partage).
   `visual` : un aperçu produit à droite sur grand écran (sous le texte sur
   téléphone). `tone="dark"` : obsidienne, titre argenté — les boutons
   passés doivent alors être `inverse` / `outline-inverse`. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  aside,
  visual,
  tone = "light",
  className = "",
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  visual?: React.ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <header className={cn(dark ? "surface-obsidian" : "surface-atmosphere border-b", "overflow-hidden", className)}>
      <Container className="pb-16 pt-12 md:pb-24 md:pt-20">
        <div
          className={cn(
            visual && "grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16",
            !visual && aside && "flex flex-col gap-6 md:flex-row md:items-start md:justify-between md:gap-10",
          )}
        >
          <div className="min-w-0 max-w-[44rem]">
            {eyebrow && (
              <p className={cn("text-[13px] font-medium tracking-[-0.005em]", dark ? "text-[var(--leman-bright)]" : "text-leman")}>
                {eyebrow}
              </p>
            )}
            <h1 className={cn("display-l", dark && "text-silver-gradient", eyebrow && "mt-5")}>{title}</h1>
            {lead && (
              <div
                className={cn(
                  "mt-6 max-w-[36rem] text-[17px] leading-[1.6] md:text-[18px]",
                  dark ? "text-[var(--silver)]" : "text-secondary-text",
                )}
              >
                {lead}
              </div>
            )}
            {children}
          </div>
          {visual && <div className="min-w-0">{visual}</div>}
          {!visual && aside && <div className="shrink-0">{aside}</div>}
        </div>
      </Container>
    </header>
  );
}

/* Rangée de boutons sous un en-tête : pleine largeur sur téléphone, côte à
   côte dès `sm`. Pilules de 48 px (appel d'une page de marque). */
export function HeroActions({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap [&>*]:h-12 [&>*]:rounded-full [&>*]:px-6", className)}>
      {children}
    </div>
  );
}

/* Titre de section d'une page de marque. `tone="dark"` sur obsidienne. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  action,
  id,
  className = "",
  tone = "light",
  align,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  action?: React.ReactNode;
  id: string;
  className?: string;
  tone?: "light" | "dark";
  align?: "start" | "center";
}) {
  return (
    <BrandHeading id={id} eyebrow={eyebrow} title={title} description={lead} action={action} className={className} tone={tone} align={align} />
  );
}

/* Bande d'une page de marque, pleine largeur, 64 / 112 px de rythme.
   `tone` : `light` (papier, filet en haut si ce n'est pas la première),
   `white` (surface blanche, filets haut et bas), `dark` (obsidienne). */
export function Section({
  children,
  className = "",
  innerClassName = "",
  labelledBy,
  label,
  id,
  first = false,
  tone = "light",
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  labelledBy?: string;
  label?: string;
  id?: string;
  /** Première bande après l'en-tête : pas de filet (l'en-tête en porte un). */
  first?: boolean;
  tone?: "light" | "white" | "dark";
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      aria-label={label}
      className={cn(
        tone === "dark" && "surface-obsidian overflow-hidden",
        tone === "white" && "border-y bg-card",
        className,
      )}
    >
      <Container>
        <div className={cn("py-16 md:py-28", tone === "light" && !first && "border-t", innerClassName)}>{children}</div>
      </Container>
    </section>
  );
}

/* Panneau encadré : un aperçu ou un calcul qui mérite son cadre. */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border bg-card p-5 sm:p-8 md:p-10", className)}>{children}</div>;
}

/* Appel final d'une page de marque : bande obsidienne, titre argenté centré,
   deux pilules au plus (`inverse` puis `outline-inverse`). Le pied de page de
   marque la prolonge sans couture. */
export function CtaBand({
  title,
  text,
  children,
  className = "",
}: {
  title: React.ReactNode;
  text?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface-obsidian overflow-hidden", className)}>
      <Container className="py-20 text-center md:py-32">
        <h2 className="display-l text-silver-gradient mx-auto max-w-3xl">{title}</h2>
        {text && <div className="mx-auto mt-5 max-w-[34rem] text-[16px] leading-relaxed text-[var(--silver)] md:text-[17px]">{text}</div>}
        <div className="mx-auto mt-10 flex w-full max-w-sm flex-col justify-center gap-3 sm:max-w-none sm:flex-row [&>*]:h-12 [&>*]:rounded-full [&>*]:px-7">
          {children}
        </div>
      </Container>
    </section>
  );
}
