import type { Metadata } from "next";
import Link from "next/link";
import { Tag, Coins, Compass, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CtaBand, PageHero, Section, SectionHeading } from "@/components/marketing/blocks";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";

export const metadata: Metadata = {
  title: "Comment fonctionne E-Dome",
  description: "Vendre ou louer sans agence, recommander un bien avec son lien et toucher la commission d'apport : les règles d'E-Dome.",
};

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
    <div className="mx-auto w-full max-w-6xl">
      <PageHero
        eyebrow="Comment ça marche"
        title="Le réseau immobilier où votre réseau vous rapporte"
        lead={<p>
          Les portails vous font payer pour être vu. Les agences prennent un pourcentage. E-Dome fait autrement : publier est
          gratuit, et ceux qui connaissent le bon acheteur sont récompensés pour l&apos;avoir présenté.
        </p>}
      />

      <Section first labelledBy="roles">
        <SectionHeading id="roles" eyebrow="Trois rôles" title="Une seule boucle, trois façons d'y entrer." />
        <div className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.t} className="rounded-xl border bg-card p-5 sm:p-6">
              <r.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
              <h3 className="mt-4 text-[16px] font-semibold leading-snug tracking-[-0.01em]">{r.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-secondary-text md:text-sm">{r.d}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section labelledBy="qui-paie">
        <SectionHeading id="qui-paie" eyebrow="Transparence" title="Qui paie quoi" />
        <dl className="mt-8 grid gap-3 sm:gap-4 md:grid-cols-3">
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
            <dt className="text-[13px] font-medium text-muted-foreground">Vendre ou louer</dt>
            <dd aria-hidden className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums">0 CHF</dd>
            <dd className="mt-4 border-t pt-4 text-[15px] leading-relaxed text-secondary-text md:text-sm"><strong className="font-semibold text-foreground">0 CHF à E-Dome</strong> sur la transaction. Publier et recevoir des demandes est gratuit.</dd>
          </div>
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
            <dt className="text-[13px] font-medium text-muted-foreground">La commission d&apos;apport (facultative)</dt>
            <dd aria-hidden className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums">12 % <span className="text-[15px] font-medium tracking-normal text-secondary-text">pour E-Dome</span></dd>
            <dd className="mt-4 border-t pt-4 text-[15px] leading-relaxed text-secondary-text md:text-sm">
              Fixée par le vendeur : un montant fixe, ou de 0,1 % à 3 % du prix de vente. Due quand la vente est conclue grâce à l&apos;apporteur (ou, pour un montant fixe, dès l&apos;acceptation du contact si le vendeur l&apos;a choisi). Sur une commission de {formatNumber(example)} CHF,
              l&apos;apporteur reçoit <strong className="font-semibold text-laiton">{formatNumber(apporteurNetChf(example))} CHF</strong> ; E-Dome retient 12 % (3 CHF au minimum).
            </dd>
          </div>
          <div className="flex flex-col rounded-xl border bg-card p-5 sm:p-6">
            <dt className="text-[13px] font-medium text-muted-foreground">Recommander</dt>
            <dd aria-hidden className="mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em]">Gratuit</dd>
            <dd className="mt-4 border-t pt-4 text-[15px] leading-relaxed text-secondary-text md:text-sm">Gratuit. Rien n&apos;est jamais ajouté au prix payé par l&apos;acheteur.</dd>
          </div>
        </dl>
      </Section>

      <Section labelledBy="regles">
        <SectionHeading id="regles" eyebrow="Le cadre" title="Quatre règles, tenues par le produit" />
        <ol className="mt-8 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
          {RULES.map((r, i) => (
            <li key={r.t} className="flex gap-4 bg-card p-5 sm:p-6">
              <span className="text-[13px] font-semibold leading-6 tabular-nums text-leman">
                <span className="sr-only">Règle </span>{String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="text-[15px] font-semibold leading-6">{r.t}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-secondary-text md:text-sm">{r.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section labelledBy="bientot">
        <SectionHeading id="bientot" title="Ce qui n'est pas encore en place"
          lead="E-Dome vient d'ouvrir. Plutôt que de faire semblant, voici ce qui arrive :" />
        <ul className="mt-8 divide-y rounded-xl border bg-card">
          {SOON.map((s) => (
            <li key={s} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:gap-5 sm:px-6">
              <Badge variant="secondary" className="self-start">À venir</Badge>
              <span className="text-[15px] leading-relaxed text-secondary-text md:text-sm">{s}</span>
            </li>
          ))}
        </ul>
      </Section>

      <CtaBand title="Publiez, recommandez ou posez-nous la question." className="mb-4">
        <Button asChild size="lg"><Link href="/publier">Publier un bien</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href="/apporteurs">Devenir apporteur <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
        <Button asChild size="lg" variant="ghost"><Link href="/aide">Une question ?</Link></Button>
      </CtaBand>
    </div>
  );
}
