import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { BadgeCheck, MapPin, ArrowRight, Building2 } from "lucide-react";
import { listAgencies } from "@/lib/supabase/agency-actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = pageMetadata({
  title: "Agences partenaires",
  description: "Les agences qui récompensent qui leur présente un vendeur, un acheteur ou un locataire.",
  path: "/agences",
});

/* ── /agences — l'annuaire des programmes d'apporteurs ───────────────────────
   Pour l'apporteur : où mon réseau peut me rapporter. Pour l'agence : être
   listée là où les apporteurs regardent. Vérifiées d'abord. */

export default async function AgencesPage() {
  const { agencies, ready } = await listAgencies();
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        variant="display"
        className="mb-10 pt-2 md:mb-14 md:pt-10"
        eyebrow="Programmes d'apporteurs"
        title="Les agences qui récompensent votre réseau"
        description="Présentez-leur un propriétaire qui vend, un acheteur ou un locataire : chacune affiche ses montants, fixes et dus à l'acceptation du contact."
      />

      {!ready ? (
        <p role="status" className="rounded-lg chip-warning-soft px-4 py-3 text-[13px]">Les agences arrivent bientôt.</p>
      ) : agencies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Aucune agence inscrite pour l'instant"
          description="Les agences qui publient leur programme d'apporteurs apparaîtront ici."
          className="py-14"
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {agencies.map((a) => (
            <li key={a.id}>
              <Link
                href={`/agences/${a.slug}`}
                className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors sm:p-6 duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-[family-name:var(--font-display)] text-[22px] font-medium leading-tight tracking-[-0.015em] text-foreground decoration-border-strong underline-offset-4 group-hover:underline">{a.name}</h2>
                  {a.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-leman" aria-label="Agence vérifiée" />}
                </div>
                <p className="mt-2 inline-flex items-center gap-1 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden />{a.zone || a.city}</p>
                {a.description && <p className="mt-3 line-clamp-3 flex-1 text-[14px] leading-relaxed text-secondary-text">{a.description}</p>}
                <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-leman">Voir le programme <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="agences-cta" className="mb-4 mt-16 flex flex-col items-start justify-between gap-8 rounded-xl border bg-card p-7 md:mt-24 md:flex-row md:items-end md:p-10">
        <div className="max-w-xl">
          <h2 id="agences-cta" className="display-m">Vous êtes une agence ou une régie&nbsp;?</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-secondary-text md:text-base">Votre programme d&apos;apporteurs en deux minutes. Formule pilote gratuite.</p>
        </div>
        <Button asChild size="lg" className="group/cta h-12 w-full shrink-0 px-6 sm:w-auto">
          <Link href="/agence">Créer le programme de mon agence <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden /></Link>
        </Button>
      </section>
    </div>
  );
}
