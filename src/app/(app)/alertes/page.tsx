import type { Metadata } from "next";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError, MigrationNotice, SavedTabs } from "@/components/saved/saved-shared";
import { AlertsList } from "@/components/saved/alerts-list";
import { listMyAlerts } from "@/lib/supabase/alert-actions";
import { ALERT_MAX } from "@/lib/alerts";

export const metadata: Metadata = { title: "Alertes" };

/* ── /alertes — les recherches enregistrées (migration 015) ──────────────────
   Route de membre (proxy). Pour chaque alerte, le nombre de biens publiés
   depuis la dernière visite (calcul côté serveur, la même recherche que
   l'Explorer) ; « Voir les résultats » ouvre l'Explorer avec ces filtres et
   remet le compteur à zéro. Pause, fréquence, suppression. */

export default async function AlertesPage() {
  const list = await listMyAlerts();
  const totalNew = list.alerts.reduce((s, a) => s + (a.active ? a.newCount ?? 0 : 0), 0);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Alertes"
        description="Vos recherches enregistrées. Les nouveaux biens qui y correspondent sont comptés ici depuis votre dernière visite, et vous sont envoyés par e-mail selon la fréquence choisie."
      />
      <SavedTabs active="alertes" alertCount={totalNew} />

      {!list.ready ? (
        <MigrationNotice what="Les alertes" />
      ) : list.failed ? (
        <LoadError title="Vos alertes n'ont pas pu être chargées" />
      ) : list.alerts.length === 0 ? (
        <EmptyState
          className="mt-6 py-14"
          icon={BellRing}
          title="Aucune alerte pour l'instant"
          description="Dans l'Explorer, choisissez vos filtres puis « Créer une alerte pour cette recherche ». Si rien ne correspond encore, « Prévenez-moi » fait la même chose."
          action={{ label: "Ouvrir l'Explorer", href: "/explorer" }}
        />
      ) : (
        <>
          <AlertsList alerts={list.alerts} />
          <p className="mt-4 text-[13px] tabular-nums text-muted-foreground">
            {list.alerts.length} alerte{list.alerts.length > 1 ? "s" : ""} sur {ALERT_MAX} possibles.
          </p>
        </>
      )}
    </div>
  );
}
