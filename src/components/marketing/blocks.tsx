import { cn } from "@/lib/utils";

/* ── Briques de mise en page des pages publiques (Server Components) ─────────
   DESIGN.md §5.0 et §3.3 : en-tête posé sur le fond de page, titres selon
   l'échelle, sections séparées par un filet et un rythme régulier. Aucun
   halo, aucune aurore, aucun bandeau sombre. Présentation seulement. */

/* En-tête d'une page publique : sur-titre, titre d'accroche, chapeau, au plus
   deux boutons (children). `aside` : un complément à droite sur grand écran
   (une action secondaire, un partage). */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  aside,
  className = "",
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("border-b pb-10 pt-2 md:pb-14 md:pt-6", className)}>
      <div className={cn(aside && "flex flex-col gap-6 md:flex-row md:items-start md:justify-between")}>
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground md:text-[48px]">
            {title}
          </h1>
          {lead && (
            <div className="mt-4 max-w-2xl text-base leading-relaxed text-secondary-text md:text-[17px]">{lead}</div>
          )}
          {children}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}

/* Rangée de boutons sous un en-tête. */
export function HeroActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-8 flex flex-wrap gap-3">{children}</div>;
}

/* Titre de section d'une page publique. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  id,
  className = "",
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", className)}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 id={id} className="text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground md:text-[28px]">
        {title}
      </h2>
      {lead && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground md:text-base">{lead}</p>}
    </div>
  );
}

/* Section d'une page publique : 64 px / 96 px de rythme, filet en haut. */
export function Section({
  children,
  className = "",
  labelledBy,
  label,
  id,
  first = false,
}: {
  children: React.ReactNode;
  className?: string;
  labelledBy?: string;
  label?: string;
  id?: string;
  /** Première section après l'en-tête : pas de filet (l'en-tête en porte un). */
  first?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      aria-label={label}
      className={cn("py-12 md:py-16", !first && "border-t", className)}
    >
      {children}
    </section>
  );
}

/* Panneau encadré (ex-bandeau sombre) : une carte blanche plus ample. */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border bg-card p-5 sm:p-8 md:p-10", className)}>{children}</div>;
}

/* Appel à l'action de fin de page : titre et texte à gauche, boutons à droite. */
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
    <section className={cn("rounded-xl border bg-card p-6 sm:p-8 md:p-10", className)}>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="max-w-xl">
          <h2 className="text-[22px] font-semibold leading-[1.25] tracking-[-0.02em] text-foreground md:text-[24px]">{title}</h2>
          {text && <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{text}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">{children}</div>
      </div>
    </section>
  );
}
