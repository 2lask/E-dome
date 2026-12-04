import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "./section-heading";

/* ── Trois portes : vendre, recommander, trouver (DESIGN.md v2 §3) ───────────
   Pas de cartes : trois colonnes posées sur la grille, chacune ouverte par
   un filet. Tout le bloc est un lien ; au survol, le filet passe à l'encre et
   la flèche avance de 2 px. Chaque action dit où elle mène. */

const DOORS = [
  {
    href: "/vendre",
    who: "Propriétaires",
    title: "Vendre ou louer",
    text: "Publiez gratuitement, proposez une commission, suivez chaque demande jusqu'à la vente.",
    cta: "Vendre avec E-Dome",
  },
  {
    href: "/apporteurs",
    who: "Tout le monde",
    title: "Recommander et gagner",
    text: "Vous connaissez quelqu'un qui cherche ? Partagez votre lien et touchez la commission.",
    cta: "Devenir apporteur",
  },
  {
    href: "/explorer",
    who: "Acheteurs et locataires",
    title: "Trouver un bien",
    text: "Des biens proposés directement par leurs propriétaires, sans frais d'agence.",
    cta: "Explorer les biens",
  },
];

export function HomeDoors() {
  return (
    <section aria-labelledby="portes-titre" className="border-t py-16 md:py-24">
      <SectionHeading id="portes-titre" title="Une place pour chacun." />

      <ul className="mt-10 grid gap-x-10 gap-y-2 md:mt-12 md:grid-cols-3">
        {DOORS.map((d) => (
          <li key={d.href} className="min-w-0">
            <Link
              href={d.href}
              className="group/door flex h-full flex-col border-t-2 border-border pb-6 pt-5 transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <span className="text-[13px] text-muted-foreground">{d.who}</span>
              <span className="mt-2 font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.015em] text-foreground">
                {d.title}
              </span>
              <span className="mt-2.5 flex-1 text-[15px] leading-relaxed text-secondary-text">{d.text}</span>
              <span className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-leman md:min-h-0">
                {d.cta}
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/door:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
