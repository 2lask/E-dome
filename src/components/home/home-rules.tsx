import Link from "next/link";
import { ArrowRight, Fingerprint, Gift, Landmark, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "./section-heading";

/* ── Engagements et appel final (DESIGN.md §5.1) ─────────────────────────────
   Quatre règles que le produit fait respecter, sur une grille de cartes
   simples, puis une dernière invitation à agir dans une carte claire. Aucune
   affirmation chiffrée nouvelle, aucun panneau sombre. */

const RULES = [
  { icon: Gift, t: "Publier est gratuit", d: "Aucun frais d'agence. E-Dome ne se rémunère que sur la commission d'apport, si elle est versée." },
  { icon: Percent, t: "Commission connue d'avance", d: "Fixée par le vendeur, en francs ou en % du prix, affichée sur l'annonce." },
  { icon: Fingerprint, t: "Tout est tracé", d: "Lien personnel, contacts horodatés : qui a amené qui est prouvé." },
  { icon: Landmark, t: "Votre argent n'est pas chez nous", d: "E-Dome ne détient jamais les fonds de la transaction." },
];

export function HomeRules() {
  return (
    <section aria-labelledby="engagements-titre" className="border-t py-16 md:py-24">
      <SectionHeading id="engagements-titre" eyebrow="Nos engagements" title="Des règles simples, tenues par le produit." />

      <ul className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {RULES.map((r) => (
          <li key={r.t} className="min-w-0">
            <Card className="h-full p-5">
              <r.icon className="h-5 w-5 text-muted-foreground" aria-hidden />
              <h3 className="mt-4 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-foreground">{r.t}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{r.d}</p>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="mt-10 flex flex-col items-start justify-between gap-6 p-6 md:flex-row md:items-center md:p-8">
        <div className="max-w-xl">
          <p className="text-[20px] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground">
            Prêt à faire travailler votre réseau ?
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
            Publier est gratuit. Par défaut, la commission n&apos;est due que si la vente se conclut grâce à un apporteur.
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg">
            <Link href="/auth/inscription?redirect=/publier">Publier mon bien</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/apporteurs">
              Devenir apporteur <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </Card>
    </section>
  );
}
