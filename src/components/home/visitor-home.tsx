import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { ListingCard } from "@/components/listing/listing-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { MyProperty } from "@/lib/my-property";
import { CinematicHero } from "./cinematic-hero";
import { CineBento } from "./cine-bento";
import { HomeDoors } from "./home-doors";
import { HomeRules } from "./home-rules";
import { SectionHeading } from "./section-heading";

/* ── Accueil VISITEUR, écran vitrine (DESIGN.md v2, docs/CRITIQUE-DESIGN.md) ─

   Comprendre la promesse en cinq secondes : l'apport d'affaires. Ordre :
   accroche éditoriale + aperçu produit marqué « illustration » → les VRAIS
   biens en ligne (la seule preuve concrète, tout de suite) → le parcours en
   trois temps → trois portes d'entrée → engagements et appel final.
   Sections séparées par un filet, rythme constant (64 / 96 px). Le cadre est
   réservé à ce qui se manipule ; aucune animation. */

const FOOTER_LINKS: [string, string][] = [
  ["/ville/neuchatel", "Logement à Neuchâtel"],
  ["/ville/lausanne", "Logement à Lausanne"],
  ["/a-propos", "Comment fonctionne E-Dome"],
  ["/tarifs", "Tarifs"],
  ["/aide", "Aide"],
  ["/conditions", "Conditions"],
  ["/confidentialite", "Confidentialité"],
  ["/contact", "Contact"],
];

export function VisitorHome({ biens }: { biens: MyProperty[] }) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <CinematicHero />

      {/* ── Derniers biens RÉELS ─────────────────────────────────────────── */}
      <section aria-labelledby="biens-titre" className="border-t py-16 md:py-24">
        <SectionHeading
          id="biens-titre"
          title="Derniers biens publiés"
          description="Proposés directement par leurs propriétaires. Ceux qui portent une commission peuvent être recommandés."
          action={
            biens.length > 0 ? (
              <Button asChild variant="outline" className="group/all">
                <Link href="/explorer">
                  Tous les biens
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/all:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                </Link>
              </Button>
            ) : undefined
          }
        />
        {biens.length > 0 ? (
          <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 md:mt-12 lg:grid-cols-3">
            {biens.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <ListingCard p={p} priority={i < 3} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            className="mt-10"
            icon={Building2}
            title="E-Dome ouvre ses portes."
            description="Les premiers biens arrivent. Publiez le vôtre et soyez parmi les premiers visibles."
            action={{ label: "Publier un bien", href: "/publier" }}
          />
        )}
      </section>

      <CineBento />
      <HomeDoors />
      <HomeRules />

      <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-6 text-[13px] text-muted-foreground">
        {FOOTER_LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md transition-colors sm:min-w-0 sm:justify-start hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-0 sm:py-1"
          >
            {label}
          </Link>
        ))}
        <span className="inline-flex min-h-11 items-center sm:ml-auto sm:min-h-0 sm:py-1">© {new Date().getFullYear()} E-Dome</span>
      </footer>
    </div>
  );
}
