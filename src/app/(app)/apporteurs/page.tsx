import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listPrimedProperties } from "@/lib/supabase/introduction-actions";
import { getDashboard } from "@/lib/supabase/dashboard-actions";
import { getMyPayout } from "@/lib/supabase/settlement-actions";
import { ApporteurHub } from "@/components/business/apporteur-hub";
import { GagnerPublic } from "@/components/business/gagner-public";

export const metadata: Metadata = pageMetadata({
  title: "Gagner en recommandant un bien",
  description:
    "Recommandez un bien avec votre lien personnel et touchez la commission fixée par le vendeur quand la personne que vous amenez achète ou loue.",
  path: "/apporteurs",
});

/* ── /apporteurs — « Gagner » ────────────────────────────────────────────────
   Membre : son espace apporteur (biens à commission, son lien en un geste,
   ses chiffres réels). Visiteur : la page publique avec les VRAIS biens à
   commission et un simulateur. L'ancien espace par mise en relation
   (`ApporteurReal`) reste dans le code, hors navigation. */
export default async function GagnerPage() {
  const user = await getCurrentUser();
  if (user) {
    const [offers, dash, payout] = await Promise.all([listPrimedProperties(), getDashboard(30), getMyPayout()]);
    return (
      <ApporteurHub offers={offers} stats={dash?.apporteur ?? null} payout={payout} />
    );
  }
  const offers = await listPrimedProperties();
  return (
    <>
      <GagnerPublic offers={offers} />
    </>
  );
}
