import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Coins, Home, Link2, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CtaBand, PageHero, Panel, Section, SectionHeading } from "@/components/marketing/blocks";
import { CommissionFlow } from "@/components/marketing/commission-flow";
import { PriceCard } from "@/components/marketing/price-card";
import { apporteurNetChf } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = {
  title: "Tarifs",
  description: "Publier est gratuit. E-Dome ne se rémunère que sur la commission d'apport : 12 %, et seulement si une commission est versée.",
};

/* ── /tarifs — un seul modèle, celui du lancement ────────────────────────────
   Publier : 0 CHF. Recommander : gratuit. E-Dome : 12 % de la commission
   d'apport (3 CHF au minimum), seulement si elle est due. Les formules pour
   professionnels restent dans le catalogue (`lib/pricing/catalog.ts`) et
   n'apparaissent pas tant qu'elles ne sont pas prêtes : aucun prix annoncé
   pour une offre qui n'existe pas encore. */

const EX_PRICE = 1_200_000;
const EX_GROSS = EX_PRICE / 100;
const EX_NET = apporteurNetChf(EX_GROSS);
const EX_FEE = EX_GROSS - EX_NET;

export default function TarifsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHero
        eyebrow="Tarifs"
        title="Rien à payer pour publier. E-Dome ne gagne que si ça marche."
        lead={<p>
          Pas d&apos;abonnement, pas de frais d&apos;annonce, aucun pourcentage sur votre prix de vente. E-Dome se rémunère
          uniquement par une part de la commission d&apos;apport, quand un apporteur a trouvé l&apos;acheteur.
        </p>}
      />

      <Section first label="Qui paie quoi">
        <div className="grid items-stretch gap-3 sm:gap-4 md:grid-cols-3">
          <PriceCard icon={<Home aria-hidden />} title="Vous vendez ou louez" price="0 CHF"
            items={["Publication illimitée, photos et vidéo", "Demandes, offres et suivi jusqu'à l'acte", "Tableau de bord en temps réel", "Commission d'apport facultative, fixée par vous"]} />
          <PriceCard featured tag="88 % pour vous" icon={<Link2 aria-hidden />} title="Vous recommandez" price="0 CHF"
            items={["Un lien personnel par bien", "Suivi de vos clics, leads et ventes", "88 % de la commission pour vous", "Paiement direct du vendeur (TWINT, virement)"]} />
          <PriceCard icon={<Coins aria-hidden />} title="E-Dome" price="12 %"
            sub="de la commission d'apport, 3 CHF au minimum"
            items={["Seulement si une commission est due", "Compris dans la commission, jamais ajouté au prix", "Rien sur une vente sans apporteur", "E-Dome ne détient jamais les fonds"]} />
        </div>
      </Section>

      <Section labelledBy="exemple">
        <div className="grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-12">
          <SectionHeading id="exemple" eyebrow="Exemple de calcul" title="Un exemple, du début à la fin" />
          <div>
            <p className="max-w-2xl text-[15px] leading-relaxed text-secondary-text md:text-base">
              Vous vendez à {formatNumber(EX_PRICE)} CHF et proposez 1 % aux apporteurs. Une amie de Sarah achète après avoir
              ouvert son lien. À l&apos;acte, la commission est calculée sur le prix final et le règlement est créé
              automatiquement.
            </p>
          </div>
        </div>
        <Panel className="mt-8 md:mt-10">
          <CommissionFlow price={EX_PRICE} rateLabel="1 %" gross={EX_GROSS} net={EX_NET} fee={EX_FEE} apporteur="Sarah" />
          <dl className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-t pt-6">
            <dt className="text-[14px] text-secondary-text">Vous gardez</dt>
            <dd className="text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-foreground sm:text-[28px]">{formatNumber(Math.round(EX_PRICE - EX_GROSS))} CHF</dd>
          </dl>
        </Panel>
        <p className="mt-3 text-[13px] text-muted-foreground">Exemple de calcul. Sans apporteur, vous ne payez rien à E-Dome.</p>
      </Section>

      <Section label="Professionnels et cadre légal">
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden /> Pour les professionnels
            </h2>
            <p className="mt-2 flex-1 text-[15px] leading-relaxed text-secondary-text md:text-sm">
              Des formules pour agences et indépendants sont en préparation. Aucun prix n&apos;est annoncé avant qu&apos;elles
              soient prêtes ; écrivez-nous pour être prévenu.
            </p>
            <Link href="/contact" className="mt-3 inline-flex min-h-11 items-center gap-1.5 self-start text-[14px] font-medium text-leman hover:underline underline-offset-4">
              Nous écrire <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]">
              <Scale className="h-4 w-4 text-muted-foreground" aria-hidden /> Le cadre
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-sm">
              La commission d&apos;apport est un courtage d&apos;indication (art. 412 ss CO), acceptée en ligne par le vendeur et
              horodatée. Détails dans les <Link href="/conditions" className="font-medium text-leman underline underline-offset-2">conditions</Link>.
            </p>
          </div>
        </div>
      </Section>

      <CtaBand title="Rien à payer pour commencer. Choisissez votre rôle." className="mb-4">
        <Button asChild size="lg" variant="outline"><Link href="/auth/inscription?redirect=/publier">Publier mon bien</Link></Button>
        <Button asChild size="lg"><Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
      </CtaBand>
    </div>
  );
}
