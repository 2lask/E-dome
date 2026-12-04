import { SectionHeading as BrandHeading } from "@/components/home/section-heading";
import { cn } from "@/lib/utils";

/* ── Briques de mise en page des pages publiques (Server Components) ─────────
   DESIGN.md v2 §2.1, §3.5 et §5.0 : les pages de marque parlent avec la voix
   de l'accueil refait. Accroche en Newsreader (`.display-l`), chapeau de
   marque, sections ouvertes par un filet et posées sur la grille (64 / 96 px),
   titres de section `.display-m`. Le cadre est réservé à ce qui se manipule
   et à l'appel final. Aucun halo, aucune aurore, aucun bandeau sombre. */

/* En-tête d'une page publique : sur-titre (le seul de la page), titre
   éditorial, chapeau, au plus deux boutons (children). `aside` : un
   complément à droite sur grand écran (un partage, une action secondaire). */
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
    <header className={cn("border-b pb-14 pt-2 md:pb-20 md:pt-10", className)}>
      <div className={cn(aside && "flex flex-col gap-6 md:flex-row md:items-start md:justify-between md:gap-10")}>
        <div className="min-w-0 max-w-[44rem]">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className={cn("display-l", eyebrow && "mt-5")}>{title}</h1>
          {lead && (
            <div className="mt-6 max-w-[36rem] text-[17px] leading-[1.6] text-secondary-text md:text-[18px]">{lead}</div>
          )}
          {children}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}

/* Rangée de boutons sous un en-tête : pleine largeur sur téléphone, côte à
   côte dès `sm`. Boutons de 48 px, comme l'accueil. */
export function HeroActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap [&>*]:h-12 [&>*]:px-6">{children}</div>
  );
}

/* Titre de section d'une page publique : celui de l'accueil (Newsreader
   `.display-m`, chapeau de marque, action alignée sur la ligne de base). Un
   sur-titre reste possible, mais la règle est d'un seul par page. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  action,
  id,
  className = "",
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  action?: React.ReactNode;
  id: string;
  className?: string;
}) {
  return <BrandHeading id={id} eyebrow={eyebrow} title={title} description={lead} action={action} className={className} />;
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
      className={cn("py-16 md:py-24", !first && "border-t", className)}
    >
      {children}
    </section>
  );
}

/* Panneau encadré : un aperçu ou un calcul qui mérite son cadre. */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border bg-card p-5 sm:p-8 md:p-10", className)}>{children}</div>;
}

/* Appel final d'une page de marque (DESIGN.md §3.4) : le seul cadre de la
   fin de page, titre éditorial à gauche, actions alignées sur la ligne de
   base du texte. Boutons de 48 px, pleine largeur sur téléphone. */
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
    <section className={cn("mb-4 mt-2 rounded-xl border bg-card p-7 md:p-10", className)}>
      <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end md:gap-10">
        <div className="max-w-xl">
          <h2 className="display-m">{title}</h2>
          {text && <p className="mt-3 text-[15px] leading-relaxed text-secondary-text md:text-base">{text}</p>}
        </div>
        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row [&>*]:h-12 [&>*]:px-6">{children}</div>
      </div>
    </section>
  );
}
