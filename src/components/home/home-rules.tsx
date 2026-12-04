import Link from "next/link";
import { ArrowRight, Fingerprint, Gift, Landmark, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "./section-heading";

/* ── Engagements et appel final (DESIGN.md v2 §3) ────────────────────────────
   Quatre règles que le produit fait respecter, posées sur la grille sans
   cartes (un filet, une icône grise, un titre, une phrase), puis un appel
   final dans le seul cadre de la section. Aucune affirmation chiffrée
   nouvelle, aucun panneau sombre. */

const RULES = [
  { icon: Gift, t: "Publier est gratuit", d: "Aucun frais d'agence. E-Dome ne se rémunère que sur la commission d'apport, si elle est versée." },
  { icon: Percent, t: "Commission connue d'avance", d: "Fixée par le vendeur, en francs ou en % du prix, affichée sur l'annonce." },
  { icon: Fingerprint, t: "Tout est tracé", d: "Lien personnel, contacts horodatés : qui a amené qui est prouvé." },
  { icon: Landmark, t: "Votre argent n'est pas chez nous", d: "E-Dome ne détient jamais les fonds de la transaction." },
];

export function HomeRules() {
  return (
    <section aria-labelledby="engagements-titre" className="border-t py-16 md:py-24">
      <SectionHeading id="engagements-titre" title="Des règles simples, tenues par le produit." />

      <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
        {RULES.map((r) => (
          <li key={r.t} className="min-w-0 border-t pt-5">
            <r.icon className="h-5 w-5 text-muted-foreground" aria-hidden />
            <h3 className="mt-4 text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-foreground">{r.t}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{r.d}</p>
          </li>
        ))}
      </ul>

      <div className="mt-16 flex flex-col items-start justify-between gap-8 rounded-xl border bg-card p-7 md:mt-20 md:flex-row md:items-end md:p-10">
        <div className="max-w-xl">
          <p className="display-m">Prêt à faire travailler votre réseau ?</p>
          <p className="mt-3 text-[15px] leading-relaxed text-secondary-text md:text-base">
            Publier est gratuit. Par défaut, la commission n&apos;est due que si la vente se conclut grâce à un apporteur.
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg" className="h-12 px-6">
            <Link href="/publier">Publier mon bien</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="group/cta h-12 px-6">
            <Link href="/apporteurs">
              Devenir apporteur
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
