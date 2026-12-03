import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listMySentDemandes } from "@/lib/supabase/inquiry-thread-actions";
import { SentDemandes } from "@/components/demandes/sent-demandes";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Mes demandes", robots: { index: false } };

/* ── /mes-demandes — côté acheteur connecté ──────────────────────────────────
   Les demandes que j'ai envoyées depuis la fiche d'un bien, avec l'échange
   et les créneaux de visite proposés par le propriétaire (migration 016).
   `?d=<demande>` ouvre une demande (lien des e-mails). */
export default async function MesDemandesPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/connexion?redirect=%2Fmes-demandes");
  const [{ demandes }, sp] = await Promise.all([listMySentDemandes(), searchParams]);
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        className="mb-8"
        title="Mes demandes"
        description="Les biens au sujet desquels vous avez écrit : réponses du propriétaire et créneaux de visite."
      />
      <SentDemandes demandes={demandes} initial={sp.d ?? null} />
    </div>
  );
}
