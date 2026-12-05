import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlatformRules } from "@/components/legal/platform-rules";
import { BrandPage, CtaBand, HeroActions, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { SellerPreview } from "@/components/marketing/seller-preview";
import { StepsTimeline } from "@/components/marketing/steps-timeline";

export const metadata: Metadata = pageMetadata({
  title: "Vendre son bien sans agence",
  description: "Vendez sans agence : annonce avec photos et vidéo, commission d'apport facultative, leads suivis en temps réel, offres et étapes jusqu'à l'acte.",
  path: "/vendre",
});

/* ── /vendre — le parcours du vendeur, tel qu'il existe ──────────────────────
   Six étapes réelles (toutes livrées), puis ce qu'E-Dome fait et ne fait pas.
   Remplace l'ancienne page « seul / accompagné » : la route accompagnée par
   une agence n'existe pas au lancement, et ses règles 3 et 4 décrivaient
   l'ancien modèle. Les quatre règles affichées viennent de `PLATFORM_RULES`,
   la même source que les conditions. */

const STEPS = [
  { t: "Publiez en cinq minutes", d: "Photos, vidéo de visite, informations clés. L'annonce est en ligne aussitôt, pensée pour le téléphone." },
  { t: "Proposez une commission (facultatif)", d: "Montant fixe ou % du prix de vente, fixé par vous. Sans vente grâce à un apporteur, rien n'est dû." },
  { t: "Le réseau recommande", d: "Chacun prend son lien personnel et partage votre bien. Vous aussi : bouton Partager et kit de diffusion." },
  { t: "Suivez tout en direct", d: "Vues, visiteurs, leads, d'où ils viennent : le tableau de bord bouge à l'instant, une alerte signale chaque lead." },
  { t: "Négociez avec méthode", d: "Notez les offres, comparez-les à votre prix, acceptez ou contre-proposez ; le copilote les analyse avec vous." },
  { t: "Jusqu'à l'acte", d: "Financement confirmé, projet d'acte du notaire, signature : à la vente, la commission se calcule sur le prix final." },
];

export default function VendrePage() {
  return (
    <BrandPage>
      <PageHero
        tone="dark"
        visual={<SellerPreview />}
        eyebrow="Vendre son bien"
        title="Vendez sans agence, avec tout un réseau derrière vous."
        lead={<p>
          Publication gratuite, aucun pourcentage sur votre prix. Vous gardez la main sur chaque visite et chaque
          offre ; le réseau d&apos;apporteurs vous amène des acheteurs.
        </p>}
      >
        <HeroActions>
          <Button asChild size="lg" variant="inverse"><Link href="/publier">Publier mon bien, gratuitement</Link></Button>
          <Button asChild size="lg" variant="outline-inverse" className="group/cta">
            <Link href="/tarifs">Voir les tarifs <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
          </Button>
        </HeroActions>
      </PageHero>

      <Section first labelledBy="parcours">
        <SectionHeading id="parcours" title="De la première photo à l'acte."
          lead="Six étapes, dans l'ordre où vous les vivrez. Vous restez maître de chacune." />
        <div className="mt-10 md:mt-14">
          <StepsTimeline steps={STEPS} />
        </div>
      </Section>

      <Section tone="white" labelledBy="payez">
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h2 id="payez" className="display-m">Ce que vous payez</h2>
            <p className="mt-8 flex items-baseline gap-3 text-foreground">
              <span className="num text-[56px] font-semibold leading-none tracking-[-0.035em] md:text-[64px]">0</span>
              <span className="text-[17px] font-medium text-secondary-text">CHF pour publier</span>
            </p>
            <p className="mt-6 max-w-[34rem] text-[15px] leading-relaxed text-secondary-text md:text-base">
              Rien pour publier. Si un apporteur vous amène l&apos;acheteur, vous versez la commission que vous avez fixée :
              88&nbsp;% à l&apos;apporteur, 12&nbsp;% à E-Dome, comprise dans le montant promis. Sans apporteur, E-Dome ne touche rien.
            </p>
            <div aria-hidden className="mt-8 max-w-[34rem]">
              <div className="flex h-1.5 overflow-hidden rounded-full bg-subtle">
                <span className="h-full w-[88%] bg-leman" />
                <span className="h-full flex-1 bg-chart-2" />
              </div>
              <div className="num mt-2.5 flex justify-between text-[12.5px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-leman" />Apporteur · 88&nbsp;%</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-chart-2" />E-Dome · 12&nbsp;%</span>
              </div>
            </div>
            <Link href="/tarifs" className="group/l mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Exemple chiffré <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </Link>
          </div>
          <div className="min-w-0">
            <h2 className="display-m">Ce que vous gardez en main</h2>
            <ul className="mt-8 divide-y border-y" aria-label="Ce qui reste à vous">
              {["Le prix", "Les visites", "Le choix de l'acheteur", "La négociation"].map((t, i) => (
                <li key={t} className="flex items-baseline gap-5 py-4">
                  <span aria-hidden className="num w-5 shrink-0 text-[15px] font-semibold leading-none text-muted-foreground">{i + 1}</span>
                  <span className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">{t}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[15px] leading-relaxed text-secondary-text">
              Le prix, les visites, le choix de l&apos;acheteur et la négociation. La vente se signe chez le notaire, par acte
              authentique (art. 216 CO) ; E-Dome vous guide jusque-là et vous rappelle les documents à réunir.
            </p>
          </div>
        </div>
      </Section>

      <Section first labelledBy="regles">
        <SectionHeading id="regles" title="Ce qu'E-Dome ne fait jamais"
          lead="Quatre règles, reprises telles quelles dans les conditions d'utilisation." />
        <div className="mt-10 md:mt-14">
          <PlatformRules variant="full" />
        </div>
      </Section>

      <CtaBand title="Votre bien, tout un réseau derrière lui."
        text="Publication gratuite, aucun pourcentage sur votre prix. Vous gardez la main sur chaque visite et chaque offre.">
        <Button asChild size="lg" variant="inverse"><Link href="/publier">Publier mon bien, gratuitement</Link></Button>
        <Button asChild size="lg" variant="outline-inverse"><Link href="/tarifs">Voir les tarifs</Link></Button>
      </CtaBand>
    </BrandPage>
  );
}
