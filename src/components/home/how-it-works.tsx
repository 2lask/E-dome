import { Card } from "@/components/ui/card";
import { SectionHeading } from "./section-heading";

/* ── Comment ça marche : trois étapes (DESIGN.md §5.1) ───────────────────────
   Trois cartes alignées, numérotées. Ni trait lumineux, ni chiffre en
   dégradé, ni pastille d'icône : le numéro et le texte suffisent. */

const STEPS = [
  {
    t: "Vous publiez",
    d: "Gratuitement : photos, vidéo, informations, et la commission que vous offrez à qui amènera l'acheteur ou le locataire.",
  },
  {
    t: "Le réseau recommande",
    d: "Chacun prend son lien personnel et le partage à qui cherche. Les demandes vous arrivent avec le nom de l'apporteur.",
  },
  {
    t: "Vente conclue, commission réglée",
    d: "Vous indiquez le prix final : la commission est calculée et réglée directement à l'apporteur. Tout est horodaté.",
  },
] as const;

export function HowItWorks() {
  return (
    <section aria-labelledby="comment-titre" className="border-t py-16 md:py-24">
      <SectionHeading id="comment-titre" eyebrow="Comment ça marche" title="Trois étapes, de l'annonce à la commission." />

      <ol className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="min-w-0">
            <Card className="h-full p-5 sm:p-6">
              <span
                aria-hidden
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border-strong text-[13px] font-semibold tabular-nums text-foreground"
              >
                {i + 1}
              </span>
              <h3 className="mt-5 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-foreground">
                <span className="sr-only">Étape {i + 1} : </span>
                {s.t}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{s.d}</p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}
