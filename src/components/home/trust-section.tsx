import Link from "next/link";
import { ArrowRight, FileSignature, Fingerprint, Landmark, MapPin, Scale, ShieldCheck } from "lucide-react";
import { Section, SectionHeading } from "@/components/marketing/blocks";
import { Reveal } from "@/components/marketing/reveal";

/* ── La confiance, à la suisse ───────────────────────────────────────────────

   Six engagements que le produit et le droit suisse tiennent, chacun avec sa
   base (article du CO, règle de la plateforme). Aucune certification ni
   affirmation d'hébergement non vérifiée. Puis les villes de lancement. */

const ITEMS = [
  { icon: Scale, t: "Un cadre légal clair", d: "La commission d'apport est un courtage d'indication (art. 412 ss CO), acceptée en ligne par le vendeur et horodatée." },
  { icon: ShieldCheck, t: "Ni mandat, ni négociation", d: "E-Dome ne signe aucun mandat et ne négocie aucun prix : le propriétaire reste maître de sa vente." },
  { icon: Landmark, t: "Votre argent n'est pas chez nous", d: "L'argent de la transaction ne passe jamais par E-Dome. La commission est payée directement à l'apporteur." },
  { icon: Fingerprint, t: "Tout est tracé", d: "Lien personnel, contacts horodatés, commission figée au moment du contact : qui a amené qui est prouvé." },
  { icon: FileSignature, t: "La vente chez le notaire", d: "Par acte authentique (art. 216 CO). E-Dome vous guide jusque-là et vous rappelle les documents à réunir." },
  { icon: MapPin, t: "Neuchâtel d'abord", d: "Un réseau local avant d'être grand : Neuchâtel, Lausanne, puis toute la Suisse romande." },
];

export function TrustSection() {
  return (
    <Section labelledBy="confiance-titre" first>
      <SectionHeading
        id="confiance-titre"
        eyebrow="Confiance"
        title="Des règles simples, tenues par le produit."
        lead="Pas de petites lignes : ce que fait E-Dome, ce qu'il ne fait jamais, et sur quoi cela repose."
      />
      <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 md:mt-16 lg:grid-cols-3">
        {ITEMS.map((it, i) => (
          <Reveal as="li" key={it.t} delay={(i % 3) * 0.06} className="min-w-0 border-t pt-6">
            <it.icon className="h-5 w-5 text-leman" strokeWidth={1.75} aria-hidden />
            <h3 className="mt-5 text-[16px] font-semibold leading-snug tracking-[-0.012em] text-foreground">{it.t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-secondary-text">{it.d}</p>
          </Reveal>
        ))}
      </ul>
      <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-6 text-[14px]">
        <span className="text-muted-foreground">Chercher un logement :</span>
        {[
          ["/ville/neuchatel", "Neuchâtel"],
          ["/ville/lausanne", "Lausanne"],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="group/l inline-flex min-h-11 items-center gap-1.5 rounded-md font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-9"
          >
            {label}
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 group-hover/l:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        ))}
      </div>
    </Section>
  );
}
