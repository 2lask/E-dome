import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { ListingCard } from "@/components/listing/listing-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BrandPage, CtaBand, Section, SectionHeading } from "@/components/marketing/blocks";
import { Reveal } from "@/components/marketing/reveal";
import type { MyProperty } from "@/lib/my-property";
import { BrandHero } from "./brand-hero";
import { NetworkShareSection } from "./network-share-section";
import { RolesSection } from "./roles-section";
import { TransparencySection } from "./transparency-section";
import { TrustSection } from "./trust-section";

/* ── Accueil VISITEUR (DESIGN.md v3 « Graphite & verre ») ────────────────────

   Un récit en bandes qui alternent clair et obsidienne :
   1. obsidienne — la promesse et la boucle E-Dome en interfaces de verre ;
   2. clair — les VRAIS derniers biens (`listPublicProperties`) ;
   3. clair — comment ça marche : vendeur, apporteur, acheteur ;
   4. obsidienne — la transparence des 12 % ;
   5. blanc — la Part du réseau (règles du moteur, statut dit franchement) ;
   6. clair — la confiance, à la suisse ;
   7. obsidienne — l'appel final, prolongé par le pied de page de marque.
   Apparition au défilement, une fois ; parallaxe très légère dans le héros. */

export function VisitorHome({ biens }: { biens: MyProperty[] }) {
  return (
    <BrandPage>
      <BrandHero />

      {/* ── Derniers biens RÉELS ─────────────────────────────────────────── */}
      <Section first labelledBy="biens-titre">
        <SectionHeading
          id="biens-titre"
          title="Derniers biens publiés"
          lead="Proposés directement par leurs propriétaires. Ceux qui portent une commission peuvent être recommandés."
          action={
            biens.length > 0 ? (
              <Button asChild variant="outline" className="group/all rounded-full px-5">
                <Link href="/explorer">
                  Tous les biens
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/all:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                </Link>
              </Button>
            ) : undefined
          }
        />
        {biens.length > 0 ? (
          <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 md:mt-14 lg:grid-cols-3">
            {biens.map((p, i) => (
              <Reveal as="li" key={p.id} delay={(i % 3) * 0.06} className="min-w-0">
                <ListingCard p={p} priority={i < 3} />
              </Reveal>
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
      </Section>

      <RolesSection />
      <TransparencySection />
      <NetworkShareSection />
      <TrustSection />

      <CtaBand
        title="Votre bien mérite tout un réseau."
        text="Publier est gratuit. Par défaut, la commission n'est due que si la vente se conclut grâce à un apporteur."
      >
        <Button asChild variant="inverse" size="xl">
          <Link href="/publier">Publier mon bien</Link>
        </Button>
        <Button asChild variant="outline-inverse" size="xl" className="group/cta">
          <Link href="/apporteurs">
            Devenir apporteur
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </Button>
      </CtaBand>
    </BrandPage>
  );
}
