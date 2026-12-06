import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationJsonLd, pageMetadata, websiteJsonLd } from "@/lib/seo";
import { countMySettlementTodos } from "@/lib/supabase/settlement-actions";
import { getCurrentUser } from "@/lib/supabase/current-user";
import { listMyProperties, listPublicProperties } from "@/lib/supabase/property-actions";
import { listMyPrimes } from "@/lib/supabase/prime-actions";
import { listMyDemandes } from "@/lib/supabase/demande-actions";
import { listMyIntroductions } from "@/lib/supabase/introduction-actions";
import { listAnswersToMe } from "@/lib/supabase/search-actions";
import { listMySentDemandes } from "@/lib/supabase/inquiry-thread-actions";
import { VisitorHome } from "@/components/home/visitor-home";
import { MemberHome } from "@/components/home/member-home";
import { countMyOpenInvoices } from "@/lib/supabase/invoice-actions";
import { PoolStrip } from "@/components/part-reseau/pool-strip";
import { loadPoolSummary } from "@/lib/supabase/part-reseau-server";

/* ── `/` — l'accueil (REBUILD.md §3.2–3.3) ───────────────────────────────────
   Composant serveur. Visiteur : la promesse, les portes d'entrée, les vrais
   derniers biens. Membre : ce qui demande son attention, calculé sur SES
   données réelles. Jamais de compte fictif. */
export const metadata: Metadata = pageMetadata({
  title: "E-Dome — vendre et louer sans agence en Suisse romande",
  absoluteTitle: true,
  description:
    "Biens à vendre et à louer à Neuchâtel, Lausanne et en Suisse romande, en direct des propriétaires. Publication gratuite ; recommandez un bien avec votre lien et touchez la commission d'apport.",
  path: "/",
});

/* Données structurées de l'accueil : l'organisation et le site, avec sa
   recherche (/explorer?q=). Rien d'autre : ni note, ni avis, ni chiffre.
   Sur l'accueil visiteur seulement : c'est celui que lisent les moteurs. */
const STRUCTURED = <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />;

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    const biens = await listPublicProperties(6);
    return <>{STRUCTURED}<VisitorHome biens={biens} /></>;
  }

  const [biens, primes, inbox, intros, answers, settlementTodos, sent, pool, openInvoices] = await Promise.all([
    listMyProperties(),
    listMyPrimes(),
    listMyDemandes(),
    listMyIntroductions(),
    listAnswersToMe(),
    countMySettlementTodos(),
    listMySentDemandes(),
    loadPoolSummary(user.id),
    countMyOpenInvoices(),
  ]);

  return (
    <MemberHome
      user={user}
      biens={biens}
      primes={primes}
      demandes={inbox.demandes}
      pending={inbox.pending}
      intros={intros}
      pendingAnswers={answers.filter((a) => a.status === "proposee").length}
      settlementTodos={settlementTodos}
      sent={sent.demandes}
      openInvoices={openInvoices}
      poolStrip={<PoolStrip summary={pool} />}
    />
  );
}
