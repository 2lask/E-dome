import Link from "next/link";
import { ArrowRight, Eye, Inbox, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { apporteurNetChf } from "@/lib/my-property";
import { cn } from "@/lib/utils";

/* ── Ouverture de l'accueil visiteur (DESIGN.md v2 §2, §5.0, écran vitrine) ──

   Le nom historique est conservé pour ne pas casser les imports. Le rendu :
   une accroche éditoriale (Newsreader), un chapeau court, deux boutons, puis
   trois RÈGLES du produit en chiffres de titrage (pas des statistiques : ce
   sont des conditions vérifiables dans le code et les Tarifs). À droite, un
   aperçu STATIQUE du tableau de bord d'un bien, marqué « Illustration » dans
   la figure ET dans sa légende. Aucune animation, aucun halo. */

const RULES = [
  { v: "0 CHF", l: "pour publier une annonce complète" },
  { v: "60 jours", l: "d'attribution pour chaque lien d'apporteur" },
  { v: "88 %", l: "de la commission versés à l'apporteur" },
];

export function CinematicHero() {
  return (
    <section aria-labelledby="accueil-titre" className="pb-16 pt-2 md:pb-24 md:pt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="eyebrow">Apport d&apos;affaires immobilier · Suisse romande</p>
          <h1 id="accueil-titre" className="display-xl mt-5">
            Votre bien, vendu <br className="hidden sm:block" />
            par tout un réseau.
          </h1>
          <p className="mt-6 max-w-[34rem] text-[17px] leading-[1.6] text-secondary-text md:text-[18px]">
            Publiez gratuitement. Chacun peut recommander votre bien avec son lien personnel ; visites, demandes et
            vente sont suivies, et la commission se calcule toute seule.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild size="lg" className="h-12 px-6">
              <Link href="/publier">Publier mon bien, gratuitement</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="group/cta h-12 px-6">
              <Link href="/apporteurs">
                Gagner en recommandant
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
              </Link>
            </Button>
          </div>

          <dl className="mt-12 grid max-w-xl grid-cols-3 border-t pt-6">
            {RULES.map((r, i) => (
              <div key={r.v} className={cn("min-w-0 pr-3", i > 0 && "border-l pl-4 sm:pl-5")}>
                <dt className="sr-only">{r.l}</dt>
                <dd className="num font-[family-name:var(--font-display)] text-[26px] font-medium leading-none tracking-[-0.02em] text-foreground md:text-[30px]">
                  {r.v}
                </dd>
                <dd aria-hidden className="mt-2 text-[12.5px] leading-snug text-muted-foreground">{r.l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <ProductPreview />
      </div>
    </section>
  );
}

/* Aperçu du tableau de bord d'un bien. ILLUSTRATION : chiffres d'exemple,
   aucun n'est une donnée réelle. */
const GROSS = 12_500;
const ACTIVITY = [
  { icon: Inbox, text: "Nouvelle demande", who: "apportée par Marc", when: "4 min" },
  { icon: Eye, text: "Visite de l'annonce", who: "via le lien de Sarah", when: "18 min" },
  { icon: Share2, text: "Annonce partagée", who: "par message", when: "1 h" },
  { icon: Link2, text: "Lien d'apporteur créé", who: "par Julie", when: "3 h" },
];
const SERIES = [8, 11, 9, 14, 13, 18, 16, 22, 20, 27, 25, 31];

function ProductPreview() {
  const max = Math.max(...SERIES);
  return (
    <figure className="min-w-0" aria-label="Illustration : tableau de bord d'un bien, chiffres d'exemple">
      <Card className="overflow-hidden shadow-raised">
        {/* Barre de la fenêtre : le bien, et la mention d'illustration. */}
        <div className="flex items-center justify-between gap-3 border-b bg-paper/60 px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-success" />
            <p className="truncate text-[13px] font-medium text-foreground">Villa à Corcelles · tableau de bord</p>
          </div>
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Illustration</span>
        </div>

        <dl className="grid grid-cols-3 divide-x border-b">
          {[
            { l: "Vues, 30 j", v: formatNumber(1_284) },
            { l: "Demandes", v: "23" },
            { l: "Via apporteurs", v: "61 %" },
          ].map((k) => (
            <div key={k.l} className="min-w-0 px-4 py-4 sm:px-5">
              <dt className="truncate text-[12px] text-muted-foreground">{k.l}</dt>
              <dd className="num mt-2 text-[22px] font-semibold leading-none tracking-[-0.02em] text-foreground sm:text-[24px]">{k.v}</dd>
            </div>
          ))}
        </dl>

        <div className="border-b px-5 pb-4 pt-4">
          <div className="flex items-baseline justify-between text-[12px] text-muted-foreground">
            <span>Demandes par semaine</span>
            <span className="num">12 sem.</span>
          </div>
          <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden>
            {SERIES.map((v, i) => (
              <span
                key={i}
                className={cn("flex-1 rounded-[3px]", i === SERIES.length - 1 ? "bg-leman" : "bg-chart-2/55")}
                style={{ height: `${Math.round((v / max) * 100)}%` }}
              />
            ))}
          </div>
        </div>

        <ul className="divide-y" aria-label="Activité (exemple)">
          {ACTIVITY.map((a, i) => (
            <li key={a.text} className={cn("flex items-center gap-3 px-5 py-2.5", i > 2 && "hidden sm:flex")}>
              <a.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">
                {a.text} <span className="text-muted-foreground">{a.who}</span>
              </span>
              <span className="num shrink-0 text-[12px] text-muted-foreground">{a.when}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 divide-x border-t bg-paper/60">
          <div className="min-w-0 px-5 py-4">
            <p className="text-[12px] leading-snug text-muted-foreground">Commission 1 % · vente 1,25 M</p>
            <p className="num mt-1.5 text-[18px] font-semibold leading-none text-laiton">{formatNumber(GROSS)}&nbsp;CHF</p>
          </div>
          <div className="min-w-0 px-5 py-4">
            <p className="text-[12px] leading-snug text-muted-foreground">L&apos;apporteur touche, net</p>
            <p className="num mt-1.5 text-[18px] font-semibold leading-none text-foreground">
              {formatNumber(apporteurNetChf(GROSS))}&nbsp;CHF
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
