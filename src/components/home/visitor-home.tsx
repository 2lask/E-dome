import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { ListingCard } from "@/components/listing/listing-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { MyProperty } from "@/lib/my-property";
import { CinematicHero } from "./cinematic-hero";
import { CineBento } from "./cine-bento";
import { HowItWorks } from "./how-it-works";
import { HomeDoors } from "./home-doors";
import { HomeRules } from "./home-rules";
import { SectionHeading } from "./section-heading";

/* ── Accueil VISITEUR (DESIGN.md §3.2, §3.3, §8) ─────────────────────────────

   Comprendre la promesse en cinq secondes : l'apport d'affaires. Ouverture
   sobre avec un aperçu étiqueté « illustration », puis des sections
   séparées par un filet et un rythme constant (64 / 96 px) : parcours,
   étapes, portes d'entrée, biens réels, engagements. Aucune animation. */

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
      <CineBento />
      <HowItWorks />
      <HomeDoors />

      {/* ── Derniers biens RÉELS ─────────────────────────────────────────── */}
      <section aria-labelledby="biens-titre" className="border-t py-16 md:py-24">
        <SectionHeading
          id="biens-titre"
          eyebrow="En ligne"
          title="Derniers biens publiés"
          action={
            biens.length > 0 ? (
              <Button asChild variant="outline">
                <Link href="/explorer">
                  Tout explorer <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            ) : undefined
          }
        />
        {biens.length > 0 ? (
          <ul className="mt-10 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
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
            action={{ label: "Publier un bien", href: "/auth/inscription?redirect=/publier" }}
          />
        )}
      </section>

      <HomeRules />

      <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-6 text-[13px] text-muted-foreground">
        {FOOTER_LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="inline-flex min-h-11 items-center rounded-md transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-0 sm:py-1"
          >
            {label}
          </Link>
        ))}
        <span className="inline-flex min-h-11 items-center sm:ml-auto sm:min-h-0 sm:py-1">© {new Date().getFullYear()} E-Dome</span>
      </footer>
    </div>
  );
}
