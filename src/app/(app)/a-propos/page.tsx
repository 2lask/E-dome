import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Tag, Coins, Compass, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandPage, CtaBand, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";

export const metadata: Metadata = pageMetadata({
  title: "Comment fonctionne E-Dome",
  description: "Vendre ou louer sans agence, recommander un bien avec son lien et toucher la commission d'apport : les règles d'E-Dome.",
  path: "/a-propos",
});

/* ── /a-propos — comment fonctionne E-Dome (REBUILD.md) ──────────────────────
   Remplace l'ancien explicatif « sept pôles » (services, formations, lives,
   boutique…), qui contredisait le produit. Ici : les trois rôles, la boucle,
   qui paie quoi, les règles — et ce qui n'est PAS encore en place, dit
   franchement. */

const ROLES = [
  { icon: Tag, t: "Vous vendez ou louez", d: "Publiez gratuitement avec photos et vidéo, recevez les demandes dans une boîte unique, gardez la main sur la vente. Si vous le souhaitez, offrez une commission à qui vous amène le bon acheteur." },
  { icon: Coins, t: "Vous connaissez quelqu'un", d: "Partagez votre lien personnel à qui cherche. Si la vente se conclut grâce à votre contact, la commission est due — vous ne négociez rien, ne représentez personne." },
  { icon: Compass, t: "Vous cherchez", d: "Des biens proposés directement par leurs propriétaires. Écrivez ou demandez une visite : votre message arrive chez le propriétaire, sans intermédiaire." },
];

const RULES = [
  { t: "E-Dome ne signe aucun mandat", d: "Ni de vente, ni de recherche. Le propriétaire reste maître de sa vente." },
  { t: "E-Dome ne négocie aucun prix", d: "Les parties s'entendent directement." },
  { t: "Une commission claire et tracée", d: "Le vendeur fixe la commission (en francs ou en % du prix) ; elle est due quand la vente est conclue grâce à l'apporteur, preuve à l'appui. E-Dome en retient 12 %." },
  { t: "E-Dome ne détient jamais vos fonds", d: "L'argent de la transaction ne passe pas par nous." },
];

const SOON = [
  "Le versement intégré des commissions, par un prestataire de paiement agréé. Aujourd'hui, une commission due est enregistrée, horodatée et suivie ; son paiement se fait directement entre les parties (TWINT, virement).",
  "Les notifications par e-mail (aujourd'hui : alerte en direct dans l'application et notifications du navigateur).",
  "La QR-facture suisse pour régler une commission en un scan.",
  "Les favoris enregistrés sur votre compte, et les profils vérifiés.",
  "Les formules pour les professionnels (agences, régies), à frais fixes.",
];

export default function AProposPage() {
  const example = 800;
  return (
    <BrandPage>
      <PageHero
        eyebrow="Comment ça marche"
        title="Le réseau immobilier où votre réseau vous rapporte"
        lead={<p>
          Les portails vous font payer pour être vu. Les agences prennent un pourcentage. E-Dome fait autrement : publier est
          gratuit, et ceux qui connaissent le bon acheteur sont récompensés pour l&apos;avoir présenté.
        </p>}
      />

      <Section first labelledBy="roles">
        <SectionHeading id="roles" title="Une seule boucle, trois façons d'y entrer." />
        <ul className="mt-10 grid gap-x-10 gap-y-10 md:mt-12 md:grid-cols-3">
          {ROLES.map((r) => (
            <li key={r.t} className="min-w-0 border-t pt-5">
              <r.icon className="h-5 w-5 text-muted-foreground" aria-hidden />
              <h3 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">{r.t}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-secondary-text">{r.d}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section tone="dark" labelledBy="qui-paie">
        <SectionHeading tone="dark" id="qui-paie" title="Qui paie quoi" lead="Publier et recommander sont gratuits. E-Dome se rémunère uniquement sur la commission d'apport, quand elle est due." />
        <dl className="mt-10 grid divide-y overflow-hidden rounded-[20px] bg-card text-foreground shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6),0_0_0_1px_rgb(255_255_255/0.08)] md:mt-12 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex min-w-0 flex-col p-6 sm:p-8">
            <dt className="text-[14px] font-medium text-secondary-text">Vendre ou louer</dt>
            <dd aria-hidden className="num mt-6 text-[40px] font-semibold leading-none tracking-[-0.03em]">0&nbsp;CHF</dd>
            <dd className="mt-6 border-t pt-5 text-[15px] leading-relaxed text-secondary-text md:text-[14.5px]"><strong className="font-semibold text-foreground">0 CHF à E-Dome</strong> sur la transaction. Publier et recevoir des demandes est gratuit.</dd>
          </div>
          <div className="flex min-w-0 flex-col p-6 sm:p-8">
            <dt className="text-[14px] font-medium text-secondary-text">La commission d&apos;apport (facultative)</dt>
            <dd aria-hidden className="num mt-6 flex items-baseline gap-2 text-[40px] font-semibold leading-none tracking-[-0.03em]">12&nbsp;% <span className="text-[15px] font-medium tracking-normal text-secondary-text">pour E-Dome</span></dd>
            <dd className="mt-6 border-t pt-5 text-[15px] leading-relaxed text-secondary-text md:text-[14.5px]">
              Fixée par le vendeur : un montant fixe, ou de 0,1&nbsp;% à 3&nbsp;% du prix de vente. Due quand la vente est conclue grâce à l&apos;apporteur (ou, pour un montant fixe, dès l&apos;acceptation du contact si le vendeur l&apos;a choisi). Sur une commission de {formatNumber(example)}&nbsp;CHF,
              l&apos;apporteur reçoit <strong className="num font-semibold text-laiton">{formatNumber(apporteurNetChf(example))}&nbsp;CHF</strong> ; E-Dome retient 12&nbsp;% (3&nbsp;CHF au minimum).
            </dd>
          </div>
          <div className="flex min-w-0 flex-col p-6 sm:p-8">
            <dt className="text-[14px] font-medium text-secondary-text">Recommander</dt>
            <dd aria-hidden className="mt-6 text-[40px] font-semibold leading-none tracking-[-0.03em]">Gratuit</dd>
            <dd className="mt-6 border-t pt-5 text-[15px] leading-relaxed text-secondary-text md:text-[14.5px]">Gratuit. Rien n&apos;est jamais ajouté au prix payé par l&apos;acheteur.</dd>
          </div>
        </dl>
      </Section>

      <Section first labelledBy="regles">
        <SectionHeading id="regles" title="Quatre règles, tenues par le produit" />
        <ol className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 md:mt-12 lg:grid-cols-4 lg:gap-x-8">
          {RULES.map((r, i) => (
            <li key={r.t} className="min-w-0 border-t pt-5">
              <span aria-hidden className="num block text-[13px] font-semibold leading-none text-leman">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-[-0.012em] text-foreground">
                <span className="sr-only">Règle {i + 1} : </span>{r.t}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-[14.5px]">{r.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section tone="white" labelledBy="bientot">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <SectionHeading className="self-start" id="bientot" title="Ce qui n'est pas encore en place"
            lead="E-Dome vient d'ouvrir. Plutôt que de faire semblant, voici ce qui arrive :" />
          <ul className="divide-y border-y">
            {SOON.map((s) => (
              <li key={s} className="flex flex-col gap-2 py-5 sm:flex-row sm:items-baseline sm:gap-6">
                <span className="w-20 shrink-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">À venir</span>
                <span className="text-[15px] leading-relaxed text-secondary-text">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <CtaBand title="Publiez, recommandez ou posez-nous la question."
        text={<Link href="/aide" className="inline-flex min-h-11 items-center font-medium text-[var(--leman-bright)] underline underline-offset-4">Une question ? Toute l&apos;aide</Link>}>
        <Button asChild size="lg" variant="inverse"><Link href="/publier">Publier un bien</Link></Button>
        <Button asChild size="lg" variant="outline-inverse" className="group/cta">
          <Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
        </Button>
      </CtaBand>
    </BrandPage>
  );
}
