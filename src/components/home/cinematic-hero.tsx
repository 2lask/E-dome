import Link from "next/link";
import { ArrowRight, Check, Eye, Inbox, Link2, Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { cn } from "@/lib/utils";

/* ── Ouverture de l'accueil visiteur (DESIGN.md §5.0, §8) ────────────────────
   Le nom historique est conservé pour ne pas casser les imports ; le rendu est
   désormais sobre : titre d'accroche (48 px max), chapeau, deux boutons, et un
   aperçu STATIQUE du tableau de bord d'un bien, étiqueté « Illustration ».
   Aucune animation, aucun halo, aucun compteur qui défile. Dessous, quatre
   règles du produit en grille, à la place de l'ancien bandeau défilant. */

const PROMISES = ["Publication gratuite", "Commission fixée par le vendeur", "Fonds jamais détenus par E-Dome"];

const FACTS = [
  { t: "0 CHF pour publier", d: "Photos, vidéo et annonce complète." },
  { t: "Lien tracé 60 jours", d: "Qui a amené qui est prouvé." },
  { t: "Commission sur le prix final", d: "Calculée à la vente, règlement suivi." },
  { t: "Paiement direct", d: "TWINT ou virement, du vendeur à l'apporteur." },
];

export function CinematicHero() {
  return (
    <section aria-labelledby="accueil-titre" className="pb-16 pt-2 md:pb-24 md:pt-8">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0">
          <p className="eyebrow mb-4">Apport d&apos;affaires immobilier · Suisse romande</p>
          <h1
            id="accueil-titre"
            className="max-w-xl text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-foreground md:text-[48px]"
          >
            Votre bien, vendu par tout un réseau.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-secondary-text md:text-[17px]">
            Publiez gratuitement avec photos et vidéo. Chacun recommande votre bien avec son lien personnel : visites,
            demandes et vente suivies en temps réel, commission calculée toute seule.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild size="lg">
              <Link href="/auth/inscription?redirect=/publier">Publier mon bien — gratuit</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/apporteurs">
                Gagner en recommandant <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
            {PROMISES.map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-leman" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <ProductPreview />
      </div>

      <ul className="mt-14 grid grid-cols-2 gap-x-6 gap-y-6 border-t pt-8 md:mt-20 lg:grid-cols-4">
        {FACTS.map((f) => (
          <li key={f.t} className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground">{f.t}</p>
            <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{f.d}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Aperçu du tableau de bord d'un bien. ILLUSTRATION : chiffres d'exemple,
   aucun n'est une donnée réelle. */
const GROSS = 12_500;
const ACTIVITY = [
  { icon: Inbox, text: "Nouvelle demande, apportée par Marc" },
  { icon: Eye, text: "Visite via le lien de Sarah" },
  { icon: Share2, text: "Annonce partagée par message" },
  { icon: Link2, text: "Lien d'apporteur créé par Julie" },
];

function ProductPreview() {
  return (
    <figure className="min-w-0" aria-label="Illustration : tableau de bord d'un bien">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-foreground">Villa à Corcelles</p>
            <p className="text-[12px] text-muted-foreground">Tableau de bord du bien</p>
          </div>
          <Badge variant="outline">Illustration</Badge>
        </div>

        <dl className="grid grid-cols-3 divide-x border-b">
          {[
            { l: "Vues", v: formatNumber(1_284) },
            { l: "Demandes", v: "23" },
            { l: "Via apporteurs", v: "61 %" },
          ].map((k) => (
            <div key={k.l} className="min-w-0 px-4 py-4 sm:px-5">
              <dt className="truncate text-[12px] text-muted-foreground">{k.l}</dt>
              <dd className="mt-1.5 text-[20px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-foreground sm:text-[22px]">
                {k.v}
              </dd>
            </div>
          ))}
        </dl>

        <div className="border-b px-5 py-4">
          <p className="text-[12px] text-muted-foreground">Vues sur 30 jours</p>
          <svg viewBox="0 0 300 64" preserveAspectRatio="none" className="mt-3 h-16 w-full" aria-hidden>
            {[16, 32, 48].map((y) => (
              <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            <path
              d="M0 56 L30 50 L60 52 L90 42 L120 45 L150 33 L180 36 L210 24 L240 27 L270 15 L300 10 L300 64 L0 64 Z"
              fill="var(--leman)"
              fillOpacity="0.08"
            />
            <path
              d="M0 56 L30 50 L60 52 L90 42 L120 45 L150 33 L180 36 L210 24 L240 27 L270 15 L300 10"
              fill="none"
              stroke="var(--leman)"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        <ul className="divide-y" aria-label="Activité (exemple)">
          {ACTIVITY.map((a, i) => (
            <li key={a.text} className={cn("flex items-center gap-3 px-5 py-3", i > 2 && "hidden sm:flex")}>
              <a.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{a.text}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 divide-x border-t bg-subtle/50">
          <div className="flex min-w-0 flex-col justify-between px-5 py-4">
            <p className="text-[12px] leading-snug text-muted-foreground">Commission 1 % · vente 1,25 M</p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums text-laiton">{formatNumber(GROSS)} CHF</p>
          </div>
          <div className="flex min-w-0 flex-col justify-between px-5 py-4">
            <p className="text-[12px] leading-snug text-muted-foreground">L&apos;apporteur touche, net</p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums text-foreground">
              {formatNumber(apporteurNetChf(GROSS))} CHF
            </p>
          </div>
        </div>
      </Card>
      <figcaption className="mt-3 text-[12px] text-muted-foreground">
        Illustration : chiffres d&apos;exemple, pas des données réelles.
      </figcaption>
    </figure>
  );
}

/* Conservé pour compatibilité : une simple carte du système, sans halo. */
export function CineCard({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <Card className={cn("p-5 sm:p-6", className)}>{children}</Card>;
}
