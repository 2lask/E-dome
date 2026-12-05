import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/marketing/blocks";
import { HeroComposition } from "./hero-composition";

/* ── Ouverture de l'accueil visiteur (DESIGN.md v3) ──────────────────────────

   Obsidienne pleine largeur. À gauche : la promesse en titre argenté très
   serré, un chapeau court, deux pilules (blanche, puis contour) et trois
   RÈGLES du produit (des conditions vérifiables dans les Tarifs, pas des
   statistiques). À droite : la boucle E-Dome en quatre interfaces de verre
   (`HeroComposition`, marquée « Illustration »). */

const RULES = [
  { v: "0 CHF", l: "pour publier une annonce complète" },
  { v: "60 jours", l: "d'attribution pour chaque lien d'apporteur" },
  { v: "88 %", l: "de la commission pour l'apporteur" },
];

export function BrandHero() {
  return (
    <section aria-labelledby="accueil-titre" className="surface-obsidian overflow-hidden">
      <Container className="pb-16 pt-14 md:pb-24 md:pt-24 lg:pb-28">
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10 xl:gap-14">
          <div className="min-w-0">
            <p className="text-[13px] font-medium tracking-[-0.005em] text-[var(--leman-bright)]">
              Apport d&apos;affaires immobilier · Suisse romande
            </p>
            <h1 id="accueil-titre" className="display-xl text-silver-gradient mt-6 pb-1 lg:text-[58px] xl:text-[68px]">
              Votre bien, vendu par tout un réseau.
            </h1>
            <p className="mt-6 max-w-[32rem] text-[17px] leading-[1.6] text-[var(--silver)] md:text-[18px]">
              Publiez gratuitement. Chacun peut recommander votre bien avec son lien personnel ; visites, demandes et
              vente sont suivies, et la commission se calcule toute seule.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild variant="inverse" size="xl" className="rounded-full">
                <Link href="/publier">Publier mon bien, gratuitement</Link>
              </Button>
              <Button asChild variant="outline-inverse" size="xl" className="group/cta rounded-full">
                <Link href="/apporteurs">
                  Gagner en recommandant
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                </Link>
              </Button>
            </div>

            <dl className="mt-14 grid max-w-xl grid-cols-3 border-t border-white/[0.1] pt-6">
              {RULES.map((r, i) => (
                <div key={r.v} className={i > 0 ? "min-w-0 border-l border-white/[0.1] pl-4 sm:pl-5" : "min-w-0 pr-3"}>
                  <dt className="sr-only">{r.l}</dt>
                  <dd className="num text-[22px] font-semibold leading-none tracking-[-0.03em] text-white sm:text-[28px]">{r.v}</dd>
                  <dd aria-hidden className="mt-2 pr-2 text-[12.5px] leading-snug text-[var(--mist)]">{r.l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroComposition />
        </div>
      </Container>
    </section>
  );
}
