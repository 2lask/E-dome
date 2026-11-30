import Link from "next/link";
import { ArrowRight, Coins, Compass, Tag } from "lucide-react";
import { SectionHeading } from "./section-heading";

/* ── Trois portes : vendre, recommander, trouver (DESIGN.md §5.1) ────────────
   Trois cartes cliquables identiques : tout le bloc est un lien, seule la
   bordure change au survol. Pas de carte dorée, de filigrane ni de halo. */

type Door = {
  href: string;
  icon: typeof Tag;
  who: string;
  title: string;
  text: string;
  cta: string;
};

const DOORS: Door[] = [
  {
    href: "/vendre",
    icon: Tag,
    who: "Propriétaires",
    title: "Vendre ou louer",
    text: "Publiez gratuitement, proposez une commission, suivez chaque demande jusqu'à la vente.",
    cta: "Commencer",
  },
  {
    href: "/apporteurs",
    icon: Coins,
    who: "Tout le monde",
    title: "Recommander et gagner",
    text: "Vous connaissez quelqu'un qui cherche ? Partagez votre lien et touchez la commission.",
    cta: "Commencer",
  },
  {
    href: "/explorer",
    icon: Compass,
    who: "Acheteurs et locataires",
    title: "Trouver un bien",
    text: "Des biens proposés directement par leurs propriétaires, sans frais d'agence.",
    cta: "Commencer",
  },
];

export function HomeDoors() {
  return (
    <section aria-labelledby="portes-titre" className="border-t py-16 md:py-24">
      <SectionHeading
        id="portes-titre"
        eyebrow="Par où commencer"
        title="Une place pour chacun."
        description="Vous vendez, vous connaissez quelqu'un qui cherche, ou vous cherchez vous-même : choisissez votre porte."
      />

      <ul className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-3">
        {DOORS.map((d) => (
          <li key={d.href} className="min-w-0">
            <Link
              href={d.href}
              className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-6"
            >
              <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <d.icon className="h-4 w-4 shrink-0" aria-hidden />
                {d.who}
              </span>
              <span className="mt-5 text-[17px] font-semibold leading-snug tracking-[-0.01em] text-foreground">{d.title}</span>
              <span className="mt-2 flex-1 text-[14px] leading-relaxed text-muted-foreground">{d.text}</span>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-leman">
                {d.cta}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
