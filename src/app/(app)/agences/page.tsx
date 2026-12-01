import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, MapPin, ArrowRight, Building2 } from "lucide-react";
import { listAgencies } from "@/lib/supabase/agency-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Agences partenaires",
  description: "Les agences qui récompensent qui leur présente un vendeur, un acheteur ou un locataire.",
};

/* ── /agences — l'annuaire des programmes d'apporteurs ───────────────────────
   Pour l'apporteur : où mon réseau peut me rapporter. Pour l'agence : être
   listée là où les apporteurs regardent. Vérifiées d'abord. */

export default async function AgencesPage() {
  const { agencies, ready } = await listAgencies();
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        eyebrow="Programmes d'apporteurs"
        title="Les agences qui récompensent votre réseau"
        description="Présentez-leur un propriétaire qui vend, un acheteur ou un locataire : chacune affiche ses montants, fixes et dus à l'acceptation du contact."
      />

      {!ready ? (
        <p role="status" className="rounded-lg chip-warning-soft px-4 py-3 text-[13px]">Les agences arrivent bientôt (base à mettre à jour).</p>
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
                className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-leman/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em] group-hover:underline">{a.name}</h2>
                  {a.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-leman" aria-label="Agence vérifiée" />}
                </div>
                <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden />{a.zone || a.city}</p>
                {a.description && <p className="mt-3 line-clamp-3 flex-1 text-[13px] leading-relaxed text-secondary-text">{a.description}</p>}
                <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-leman">Voir le programme <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Card className="mt-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Vous êtes une agence ou une régie ?</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Votre programme d&apos;apporteurs en deux minutes. Formule pilote gratuite.</p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/agence">Créer le programme de mon agence <ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </Button>
      </Card>
    </div>
  );
}
