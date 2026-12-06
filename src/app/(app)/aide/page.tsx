import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandPage, Container, CtaBand, PageHero } from "@/components/marketing/blocks";
import { FaqList } from "@/components/marketing/faq-list";
import { TocNav } from "@/components/marketing/toc-nav";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { JsonLd } from "@/components/seo/json-ld";
import { faqJsonLd, nodeText, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Aide : questions fréquentes",
  description: "Réponses aux questions sur E-Dome : publier un bien, vendre sans agence, la commission d'apport, son versement et la confidentialité.",
  path: "/aide",
});

/* ── /aide — le centre d'aide (REBUILD.md §8) ────────────────────────────────

   Réécrit entièrement : l'ancienne FAQ décrivait un autre produit (examen des
   annonces sous 48 h, réservations, TWINT et PayPal, rôle « Hôte ») et
   affirmait des faits non vérifiés (« serveurs en Suisse, certifiés ISO
   27001 »). Chaque réponse ci-dessous décrit ce que fait VRAIMENT E-Dome
   aujourd'hui — et dit ce qui n'est pas encore en place. */

const EX_PRICE = 1_200_000;
const EX_GROSS = EX_PRICE / 100;

const SECTIONS: { title: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    title: "Démarrer",
    items: [
      {
        q: "Est-ce gratuit ?",
        a: <>Oui. Publier un bien, chercher, contacter un propriétaire et recommander sont gratuits. E-Dome ne prend rien sur le prix de vente. Seule rémunération : 12 % de la commission d&apos;apport (3 CHF au minimum), et seulement si une commission est effectivement due à un apporteur.</>,
      },
      {
        q: "Comment créer un compte ?",
        a: <>Cliquez sur « Créer un compte » : prénom, nom, e-mail et mot de passe. Si une confirmation est demandée, ouvrez le lien reçu par e-mail pour activer votre compte.</>,
      },
    ],
  },
  {
    title: "Publier et vendre",
    items: [
      {
        q: "Comment publier un bien ?",
        a: <>« Publier un bien » : le bien, les photos et la vidéo, l&apos;annonce, la commission pour les apporteurs (facultative), puis l&apos;attestation. L&apos;annonce est en ligne immédiatement.</>,
      },
      {
        q: "Combien de photos et de vidéos ?",
        a: <>Jusqu&apos;à 15 photos (JPEG, PNG ou WebP), redimensionnées automatiquement, et une vidéo de visite (MP4 ou MOV, 50 Mo au plus). La vidéo passe en grand en haut de l&apos;annonce.</>,
      },
      {
        q: "Où arrivent les demandes ?",
        a: <>Dans « Demandes », avec le message, les coordonnées et, si la personne vient du lien d&apos;un apporteur, la mention « Apporté par… ». Une alerte s&apos;affiche aussi en direct sur toutes les pages ; vous pouvez activer les notifications du navigateur depuis « Demandes ».</>,
      },
      {
        q: "Comment suivre une vente jusqu'à l'acte ?",
        a: <>Dans chaque demande : faites avancer l&apos;étape (échange, visite, offre), notez les offres reçues (montant, financement, conditions), acceptez, refusez ou contre-proposez, puis cochez les étapes jusqu&apos;à l&apos;acte authentique chez le notaire. À la vente, indiquez le prix final : la commission de l&apos;apporteur est calculée automatiquement.</>,
      },
      {
        q: "Puis-je modifier ou retirer une annonce ?",
        a: <>Oui, depuis « Mes biens ». Une annonce liée à une commission déjà due est conservée comme preuve : écrivez-nous pour la clore.</>,
      },
    ],
  },
  {
    title: "La commission et les apporteurs",
    items: [
      {
        q: "Qu'est-ce que la commission d'apport ?",
        a: <>Un montant que le vendeur promet à qui lui amène l&apos;acheteur ou le locataire : soit un montant fixe, soit un pourcentage du prix de vente (0,1 % à 3 %). Exemple : une vente à {formatNumber(EX_PRICE)} CHF avec 1 % donne {formatNumber(EX_GROSS)} CHF de commission ; l&apos;apporteur reçoit {formatNumber(apporteurNetChf(EX_GROSS))} CHF, E-Dome {formatNumber(EX_GROSS - apporteurNetChf(EX_GROSS))} CHF.</>,
      },
      {
        q: "Quand est-elle due ?",
        a: <>Par défaut, quand la vente ou le bail est conclu grâce à la personne amenée (courtage d&apos;indication, art. 412 ss CO). Pour un montant fixe, le vendeur peut choisir qu&apos;elle soit due dès qu&apos;il accepte le contact ; c&apos;est alors indiqué sur l&apos;annonce.</>,
      },
      {
        q: "Comment le contact est-il attribué à l'apporteur ?",
        a: <>Par son lien personnel. Toute personne qui l&apos;ouvre puis écrit au vendeur dans les 60 jours lui est attribuée, et les conditions de la commission sont figées à ce moment-là.</>,
      },
      {
        q: "Comment la commission est-elle versée ?",
        a: <>Directement par le vendeur à l&apos;apporteur, par TWINT ou virement. À la vente, un règlement est créé automatiquement dans « Règlements » : le vendeur déclare le paiement, l&apos;apporteur le confirme. E-Dome ne détient jamais les fonds.</>,
      },
      {
        q: "Qui peut être apporteur ?",
        a: <>Toute personne majeure résidant en Suisse, hors Tessin (où le courtage immobilier est soumis à autorisation). Aucune formation n&apos;est nécessaire : vous signalez une occasion, vous ne négociez rien et ne représentez personne.</>,
      },
    ],
  },
  {
    title: "Confidentialité",
    items: [
      {
        q: "Qui voit mes coordonnées ?",
        a: <>Quand vous écrivez à propos d&apos;un bien, seul son propriétaire les reçoit. L&apos;apporteur dont vous avez suivi le lien voit seulement l&apos;étape de la demande et sa commission, jamais votre nom ni vos coordonnées.</>,
      },
      {
        q: "Les visites sont-elles suivies ?",
        a: <>Oui, de façon anonyme : un identifiant aléatoire (jamais l&apos;adresse IP) compte les visites et rattache un contact au lien d&apos;un apporteur. Détails dans la <Link href="/confidentialite" className="text-leman underline underline-offset-2">politique de confidentialité</Link>.</>,
      },
      {
        q: "Comment supprimer mon compte ?",
        a: <>Dans <Link href="/parametres?section=donnees" className="text-leman underline underline-offset-2">Réglages, Données et confidentialité</Link>. S&apos;il reste un règlement en cours, il faut d&apos;abord le terminer. Les factures sont conservées dix ans, comme la loi l&apos;exige. Vous pouvez aussi y télécharger une copie de vos données.</>,
      },
    ],
  },
  {
    title: "Technique",
    items: [
      {
        q: "Y a-t-il une application mobile ?",
        a: <>E-Dome fonctionne dans le navigateur de votre téléphone. Vous pouvez l&apos;ajouter à votre écran d&apos;accueil depuis le menu du navigateur pour l&apos;ouvrir comme une application.</>,
      },
      {
        q: "Je rencontre un problème",
        a: <>Décrivez-le depuis la page <Link href="/contact" className="text-leman underline underline-offset-2">Contact</Link> (ce que vous faisiez, votre appareil, votre navigateur). Nous vous répondons par e-mail.</>,
      },
    ],
  },
];

export default function AidePage() {
  const toc = SECTIONS.map((s) => ({ id: slug(s.title), label: s.title }));
  const total = SECTIONS.reduce((n, s) => n + s.items.length, 0);
  /* FAQPage : les mêmes questions et réponses que la page, en texte brut. */
  const faq = faqJsonLd(SECTIONS.flatMap((s) => s.items.map((it) => ({ q: it.q, a: nodeText(it.a).replace(/\s+/g, " ").trim() }))));
  return (
    <BrandPage>
      <JsonLd data={faq} />
      <PageHero
        eyebrow="Centre d'aide"
        title="Aide"
        lead={<>
          <p>Les réponses aux questions les plus fréquentes. Pour le reste, <Link href="/contact" className="font-medium text-leman underline underline-offset-4">écrivez-nous</Link>.</p>
          <p className="num mt-3 text-[13px] text-muted-foreground">{total} réponses, en {SECTIONS.length} thèmes</p>
        </>}
      />

      <Container>
      <nav aria-label="Sections de l'aide" className="flex flex-wrap gap-2 pt-8 lg:hidden">
        {SECTIONS.map((s) => (
          <a key={s.title} href={`#${slug(s.title)}`} className="inline-flex min-h-11 shrink-0 items-center rounded-lg border bg-card px-3.5 text-[14px] text-secondary-text transition-colors duration-150 hover:border-border-strong hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {s.title}
          </a>
        ))}
      </nav>

      <div className="grid gap-12 pb-20 pt-10 md:pb-28 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-20 lg:pt-16">
        <aside className="hidden lg:block">
          <div className="sticky top-8 space-y-8">
            <TocNav items={toc} label="Sommaire de l'aide" />
            <div className="border-t pl-4 pt-5">
              <p className="text-[13px] font-medium text-foreground">Pas de réponse ici ?</p>
              <Link href="/contact" className="group/l mt-1 inline-flex min-h-10 items-center gap-1.5 rounded-md text-[13px] font-medium text-leman focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Écrivez-nous <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
              </Link>
            </div>
          </div>
        </aside>

        <div className="min-w-0 max-w-3xl space-y-16 md:space-y-20">
          {SECTIONS.map((s) => (
            <section key={s.title} id={slug(s.title)} aria-labelledby={`${slug(s.title)}-t`} className="scroll-mt-20">
              <h2 id={`${slug(s.title)}-t`} className="mb-5 text-[24px] font-semibold leading-tight tracking-[-0.028em] text-foreground md:text-[28px]">{s.title}</h2>
              <FaqList items={s.items} />
            </section>
          ))}
        </div>
      </div>
      </Container>

      <CtaBand title="Une question sans réponse ?" text="Décrivez-la depuis la page Contact : nous vous répondons par e-mail.">
        <Button asChild size="lg" variant="inverse" className="group/cta">
          <Link href="/contact">Nous écrire <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
        </Button>
      </CtaBand>
    </BrandPage>
  );
}

function slug(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
