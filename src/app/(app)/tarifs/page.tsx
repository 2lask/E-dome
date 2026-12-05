import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, Building2, Coins, Home, Link2, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandPage, CtaBand, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { CommissionFlow } from "@/components/marketing/commission-flow";
import { PriceCard, PriceTable } from "@/components/marketing/price-card";
import { apporteurNetChf } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = pageMetadata({
  title: "Tarifs : publier gratuitement",
  description: "Publier est gratuit. E-Dome ne se rémunère que sur la commission d'apport : 12 %, et seulement si une commission est versée.",
  path: "/tarifs",
});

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
    <BrandPage>
      <PageHero
        eyebrow="Tarifs"
        title={<>Rien à payer pour publier. <span className="whitespace-nowrap">E-Dome</span> ne gagne que si ça marche.</>}
        lead={<p>
          Pas d&apos;abonnement, pas de frais d&apos;annonce, aucun pourcentage sur votre prix de vente. E-Dome se rémunère
          uniquement par une part de la commission d&apos;apport, quand un apporteur a trouvé l&apos;acheteur.
        </p>}
      />

      <Section first labelledBy="qui-paie">
        <SectionHeading id="qui-paie" title="Qui paie quoi" />
        <div className="mt-10 md:mt-12">
          <PriceTable label="Les trois rôles">
            <PriceCard icon={<Home aria-hidden />} title="Vous vendez ou louez" price="0 CHF"
              sub="pour publier et recevoir des demandes"
              items={["Publication illimitée, photos et vidéo", "Demandes, offres et suivi jusqu'à l'acte", "Tableau de bord en temps réel", "Commission d'apport facultative, fixée par vous"]} />
            <PriceCard icon={<Link2 aria-hidden />} title="Vous recommandez" price="0 CHF"
              sub="88 % de la commission pour vous"
              items={["Un lien personnel par bien", "Suivi de vos clics, leads et ventes", "Paiement direct du vendeur (TWINT, virement)"]} />
            <PriceCard icon={<Coins aria-hidden />} title="E-Dome" price="12 %"
              sub="de la commission d'apport, 3 CHF au minimum"
              items={["Seulement si une commission est due", "Compris dans la commission, jamais ajouté au prix", "Rien sur une vente sans apporteur", "E-Dome ne détient jamais les fonds"]} />
          </PriceTable>
        </div>
      </Section>

      <Section tone="dark" labelledBy="exemple">
        <SectionHeading
          tone="dark"
          id="exemple"
          title="Un exemple, du début à la fin"
          lead={<>
            Vous vendez à {formatNumber(EX_PRICE)}&nbsp;CHF et proposez 1&nbsp;% aux apporteurs. Une amie de Sarah achète après
            avoir ouvert son lien. À l&apos;acte, la commission est calculée sur le prix final et le règlement est créé
            automatiquement.
          </>}
        />
        <figure className="mt-10 md:mt-12">
          <div className="overflow-hidden rounded-[20px] bg-card text-foreground shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6),0_0_0_1px_rgb(255_255_255/0.08)]">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3 sm:px-8">
              <p className="text-[13px] font-medium text-foreground">Vente avec un apporteur</p>
              <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Exemple</span>
            </div>
            <div className="p-5 pt-8 sm:p-8 md:p-10">
              <CommissionFlow price={EX_PRICE} rateLabel="1 %" gross={EX_GROSS} net={EX_NET} fee={EX_FEE} apporteur="Sarah" />
            </div>
            <dl className="flex flex-wrap items-baseline justify-between gap-3 border-t bg-paper/60 px-5 py-5 sm:px-8 md:px-10">
              <dt className="text-[14px] text-secondary-text">Vous gardez</dt>
              <dd className="num whitespace-nowrap text-[26px] font-semibold leading-none tracking-[-0.02em] text-foreground sm:text-[30px]">{formatNumber(Math.round(EX_PRICE - EX_GROSS))}&nbsp;CHF</dd>
            </dl>
          </div>
          <figcaption className="mt-4 text-[13px] text-[var(--mist)]">Exemple de calcul. Sans apporteur, vous ne payez rien à E-Dome.</figcaption>
        </figure>
      </Section>

      <Section first label="Professionnels et cadre légal">
        <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
          <div className="flex min-w-0 flex-col border-t pt-5">
            <Building2 className="h-5 w-5 text-muted-foreground" aria-hidden />
            <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
              Pour les professionnels
            </h2>
            <p className="mt-2.5 max-w-[34rem] flex-1 text-[15px] leading-relaxed text-secondary-text">
              Des formules pour agences et indépendants sont en préparation. Aucun prix n&apos;est annoncé avant qu&apos;elles
              soient prêtes ; écrivez-nous pour être prévenu.
            </p>
            <Link href="/contact" className="group/l mt-4 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md text-[14px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Nous écrire <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </Link>
          </div>
          <div className="flex min-w-0 flex-col border-t pt-5">
            <Scale className="h-5 w-5 text-muted-foreground" aria-hidden />
            <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
              Le cadre
            </h2>
            <p className="mt-2.5 max-w-[34rem] text-[15px] leading-relaxed text-secondary-text">
              La commission d&apos;apport est un courtage d&apos;indication (art. 412 ss CO), acceptée en ligne par le vendeur et
              horodatée. Détails dans les <Link href="/conditions" className="font-medium text-leman underline underline-offset-2">conditions</Link>.
            </p>
          </div>
        </div>
      </Section>

      <CtaBand title="Rien à payer pour commencer. Choisissez votre rôle.">
        <Button asChild size="lg" variant="inverse"><Link href="/publier">Publier mon bien</Link></Button>
        <Button asChild size="lg" variant="outline-inverse" className="group/cta">
          <Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
        </Button>
      </CtaBand>
    </BrandPage>
  );
}
