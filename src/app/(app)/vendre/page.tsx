import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Check, Coins, FileSignature, Gavel, Link2, LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlatformRules } from "@/components/legal/platform-rules";
import { CtaBand, HeroActions, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { StepsTimeline } from "@/components/marketing/steps-timeline";

export const metadata: Metadata = {
  title: "Vendre son bien",
  description: "Vendez sans agence : annonce avec photos et vidéo, commission d'apport facultative, leads suivis en temps réel, offres et étapes jusqu'à l'acte.",
};

/* ── /vendre — le parcours du vendeur, tel qu'il existe ──────────────────────
   Six étapes réelles (toutes livrées), puis ce qu'E-Dome fait et ne fait pas.
   Remplace l'ancienne page « seul / accompagné » : la route accompagnée par
   une agence n'existe pas au lancement, et ses règles 3 et 4 décrivaient
   l'ancien modèle. Les quatre règles affichées viennent de `PLATFORM_RULES`,
   la même source que les conditions. */

const STEPS = [
  { icon: Camera, t: "Publiez en cinq minutes", d: "Photos, vidéo de visite, informations clés. L'annonce est en ligne aussitôt, pensée pour le téléphone." },
  { icon: Coins, t: "Proposez une commission (facultatif)", d: "Montant fixe ou % du prix de vente, fixé par vous. Sans vente grâce à un apporteur, rien n'est dû." },
  { icon: Link2, t: "Le réseau recommande", d: "Chacun prend son lien personnel et partage votre bien. Vous aussi : bouton Partager et kit de diffusion." },
  { icon: LineChart, t: "Suivez tout en direct", d: "Vues, visiteurs, leads, d'où ils viennent : le tableau de bord bouge à l'instant, une alerte signale chaque lead." },
  { icon: Gavel, t: "Négociez avec méthode", d: "Notez les offres, comparez-les à votre prix, acceptez ou contre-proposez ; le copilote les analyse avec vous." },
  { icon: FileSignature, t: "Jusqu'à l'acte", d: "Financement confirmé, projet d'acte du notaire, signature : à la vente, la commission se calcule sur le prix final." },
];

export default function VendrePage() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHero
        eyebrow="Vendre son bien"
        title="Vendez sans agence, avec tout un réseau derrière vous."
        lead={<p>
          Publication gratuite, aucun pourcentage sur votre prix. Vous gardez la main sur chaque visite et chaque
          offre ; le réseau d&apos;apporteurs vous amène des acheteurs.
        </p>}
      >
        <HeroActions>
          <Button asChild size="lg"><Link href="/auth/inscription?redirect=/publier">Publier mon bien — gratuit</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/tarifs">Voir les tarifs <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
        </HeroActions>
      </PageHero>

      <Section first labelledBy="parcours">
        <SectionHeading id="parcours" eyebrow="Le parcours" title="De la première photo à l'acte."
          lead="Six étapes, dans l'ordre où vous les vivrez. Vous restez maître de chacune." />
        <div className="mt-10 md:mt-12">
          <StepsTimeline steps={STEPS.map((s) => ({ icon: <s.icon aria-hidden />, t: s.t, d: s.d }))} />
        </div>
      </Section>

      <Section label="Ce que vous payez et ce que vous gardez">
        <div className="grid gap-3 sm:gap-4 md:grid-cols-5">
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-8 md:col-span-3">
            <h2 className="text-[13px] font-medium text-muted-foreground">Ce que vous payez</h2>
            <p className="mt-3 flex items-baseline gap-2 text-foreground">
              <span className="text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[48px]">0</span>
              <span className="text-[17px] font-medium text-secondary-text">CHF pour publier</span>
            </p>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-secondary-text md:text-sm">
              Rien pour publier. Si un apporteur vous amène l&apos;acheteur, vous versez la commission que vous avez fixée :
              88 % à l&apos;apporteur, 12 % à E-Dome, comprise dans le montant promis. Sans apporteur, E-Dome ne touche rien.
            </p>
            <div aria-hidden className="mt-6">
              <div className="flex h-2 overflow-hidden rounded-full bg-subtle">
                <span className="h-full w-[88%] bg-leman" />
                <span className="h-full flex-1 bg-chart-2" />
              </div>
              <div className="mt-2 flex justify-between text-[12px] tabular-nums text-muted-foreground">
                <span>Apporteur · 88 %</span><span>E-Dome · 12 %</span>
              </div>
            </div>
            <Link href="/tarifs" className="mt-5 inline-flex min-h-11 items-center gap-1.5 self-start text-[14px] font-medium text-leman underline-offset-4 hover:underline">
              Exemple chiffré <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-8 md:col-span-2">
            <h2 className="text-[13px] font-medium text-muted-foreground">Ce que vous gardez en main</h2>
            <ul className="mt-4 divide-y border-y" aria-label="Ce qui reste à vous">
              {["Le prix", "Les visites", "Le choix de l'acheteur", "La négociation"].map((t) => (
                <li key={t} className="flex items-center gap-2.5 py-2.5 text-[15px] font-medium text-foreground">
                  <Check className="h-4 w-4 shrink-0 text-leman" aria-hidden />{t}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[15px] leading-relaxed text-secondary-text md:text-sm">
              Le prix, les visites, le choix de l&apos;acheteur et la négociation. La vente se signe chez le notaire, par acte
              authentique (art. 216 CO) ; E-Dome vous guide jusque-là et vous rappelle les documents à réunir.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="regles">
        <SectionHeading id="regles" eyebrow="Nos limites" title="Ce qu'E-Dome ne fait jamais"
          lead="Quatre règles, reprises telles quelles dans les conditions d'utilisation." />
        <div className="mt-8">
          <PlatformRules variant="full" />
        </div>
      </Section>

      <CtaBand title="Votre bien, tout un réseau derrière lui." className="mb-4"
        text="Publication gratuite, aucun pourcentage sur votre prix. Vous gardez la main sur chaque visite et chaque offre.">
        <Button asChild size="lg"><Link href="/auth/inscription?redirect=/publier">Publier mon bien — gratuit</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href="/tarifs">Voir les tarifs</Link></Button>
      </CtaBand>
    </div>
  );
}
